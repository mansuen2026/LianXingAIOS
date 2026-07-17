use std::{
    io::Write,
    process::{Child, Command, Stdio},
    sync::{Arc, Mutex},
    time::Duration,
};

use serde::Serialize;
use tauri::State;

#[derive(Default)]
pub struct WindowsTtsProcess {
    child: Arc<Mutex<Option<Child>>>,
}

impl WindowsTtsProcess {
    pub fn stop(&self) {
        if let Ok(mut guard) = self.child.lock() {
            if let Some(mut child) = guard.take() {
                let _ = child.kill();
                let _ = child.wait();
            }
        }
        let _ = std::fs::remove_file(tts_wave_path());
    }
}

impl Clone for WindowsTtsProcess {
    fn clone(&self) -> Self {
        Self {
            child: Arc::clone(&self.child),
        }
    }
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WindowsTtsHealth {
    healthy: bool,
    message: String,
    voice: Option<String>,
    language: Option<String>,
}

#[tauri::command]
pub async fn windows_tts_health() -> WindowsTtsHealth {
    #[cfg(not(target_os = "windows"))]
    return WindowsTtsHealth {
        healthy: false,
        message: "Windows speech playback requires Windows.".into(),
        voice: None,
        language: None,
    };

    #[cfg(target_os = "windows")]
    match tokio::task::spawn_blocking(available_voice).await {
        Ok(Ok((voice, language))) => WindowsTtsHealth {
            healthy: true,
            message: "Windows Mandarin speech playback is available.".into(),
            voice: Some(voice),
            language: Some(language),
        },
        _ => WindowsTtsHealth {
            healthy: false,
            message: "A Windows Chinese speech voice is not installed.".into(),
            voice: None,
            language: None,
        },
    }
}

#[tauri::command]
pub async fn windows_tts_speak(
    process: State<'_, WindowsTtsProcess>,
    text: String,
    language: String,
    voice: Option<String>,
    rate: f32,
    volume: f32,
) -> Result<(), String> {
    let content = text.trim().to_owned();
    if content.is_empty() {
        return Ok(());
    }
    if content.chars().count() > 100_000
        || !(-10.0..=10.0).contains(&rate)
        || !(0.0..=1.0).contains(&volume)
    {
        return Err("Speech playback settings are invalid.".into());
    }
    process.stop();
    let registry = process.inner().clone();
    tokio::task::spawn_blocking(move || {
        speak_blocking(registry, content, language, voice, rate, volume)
    })
    .await
    .map_err(|_| "Windows speech playback failed.".to_owned())?
}

#[tauri::command]
pub fn windows_tts_stop(process: State<'_, WindowsTtsProcess>) {
    process.stop();
}

#[cfg(target_os = "windows")]
fn available_voice() -> Result<(String, String), String> {
    let output = powershell()
        .args([
            "-NoLogo",
            "-NoProfile",
            "-NonInteractive",
            "-Command",
            voice_script(),
        ])
        .stdin(Stdio::null())
        .stderr(Stdio::null())
        .output()
        .map_err(|_| "Windows speech playback is unavailable.")?;
    if !output.status.success() {
        return Err("A Windows Chinese speech voice is not installed.".into());
    }
    let value = String::from_utf8_lossy(&output.stdout);
    let mut parts = value.trim().splitn(2, '|');
    let voice = parts.next().unwrap_or_default().trim();
    let language = parts.next().unwrap_or_default().trim();
    if voice.is_empty() || language.is_empty() {
        Err("A Windows Chinese speech voice is not installed.".into())
    } else {
        Ok((voice.to_owned(), language.to_owned()))
    }
}

#[cfg(target_os = "windows")]
fn speak_blocking(
    registry: WindowsTtsProcess,
    text: String,
    language: String,
    voice: Option<String>,
    rate: f32,
    volume: f32,
) -> Result<(), String> {
    let script = r#"
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Speech
$speaker = New-Object System.Speech.Synthesis.SpeechSynthesizer
try {
  $voices = $speaker.GetInstalledVoices() | Where-Object { $_.Enabled } | ForEach-Object { $_.VoiceInfo }
  $selected = $null
  if ($env:LX_TTS_VOICE) { $selected = $voices | Where-Object { $_.Name -like ($env:LX_TTS_VOICE + '*') } | Select-Object -First 1 }
  if ($null -eq $selected) { $selected = $voices | Where-Object { $_.Culture.Name -eq 'zh-CN' } | Select-Object -First 1 }
  if ($null -eq $selected) { $selected = $voices | Where-Object { $_.Name -match 'Hanhan' } | Select-Object -First 1 }
  if ($null -eq $selected) { $selected = $voices | Where-Object { $_.Culture.Name -like 'zh-*' } | Select-Object -First 1 }
  if ($null -eq $selected) { throw 'No Chinese voice is installed.' }
  $speaker.SelectVoice($selected.Name)
  $speaker.Rate = [int]$env:LX_TTS_RATE
  $speaker.Volume = [int]$env:LX_TTS_VOLUME
  $speaker.SetOutputToWaveFile($env:LX_TTS_WAV)
  $speaker.Speak([Console]::In.ReadToEnd())
  $speaker.SetOutputToDefaultAudioDevice()
  $player = New-Object System.Media.SoundPlayer($env:LX_TTS_WAV)
  $player.PlaySync()
} finally {
  $speaker.Dispose()
  Remove-Item -LiteralPath $env:LX_TTS_WAV -Force -ErrorAction SilentlyContinue
}
"#;
    let wave_path = tts_wave_path();
    let _ = std::fs::remove_file(&wave_path);
    let mut child = powershell()
        .args([
            "-NoLogo",
            "-NoProfile",
            "-NonInteractive",
            "-Command",
            script,
        ])
        .env("LX_TTS_LANGUAGE", language)
        .env("LX_TTS_VOICE", voice.unwrap_or_default())
        .env("LX_TTS_RATE", rate.round().to_string())
        .env("LX_TTS_VOLUME", (volume * 100.0).round().to_string())
        .env("LX_TTS_WAV", &wave_path)
        .stdin(Stdio::piped())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .spawn()
        .map_err(|_| "Windows speech playback could not start.")?;
    child
        .stdin
        .take()
        .ok_or("Windows speech input could not be opened.")?
        .write_all(text.as_bytes())
        .map_err(|_| "Windows speech input failed.")?;
    {
        let mut guard = registry
            .child
            .lock()
            .map_err(|_| "Windows speech process lock failed.")?;
        *guard = Some(child);
    }
    loop {
        let status = {
            let mut guard = registry
                .child
                .lock()
                .map_err(|_| "Windows speech process lock failed.")?;
            match guard.as_mut() {
                Some(child) => child
                    .try_wait()
                    .map_err(|_| "Windows speech playback failed.")?,
                None => return Ok(()),
            }
        };
        if let Some(status) = status {
            if let Ok(mut guard) = registry.child.lock() {
                guard.take();
            }
            return if status.success() {
                let _ = std::fs::remove_file(&wave_path);
                Ok(())
            } else {
                let _ = std::fs::remove_file(&wave_path);
                Err("Windows speech playback failed.".into())
            };
        }
        std::thread::sleep(Duration::from_millis(25));
    }
}

fn tts_wave_path() -> std::path::PathBuf {
    std::env::temp_dir().join("lianxing-ai-os-tts.wav")
}

#[cfg(target_os = "windows")]
fn voice_script() -> &'static str {
    r#"
$ErrorActionPreference = 'Stop'
$speaker = New-Object -ComObject SAPI.SpVoice
try {
  $voices = $speaker.GetVoices()
  $selected = $voices | Where-Object { $_.GetAttribute('Language') -eq '804' } | Select-Object -First 1
  if ($null -eq $selected) { $selected = $voices | Where-Object { $_.GetDescription() -match 'Hanhan' } | Select-Object -First 1 }
  if ($null -eq $selected) { $selected = $voices | Where-Object { $_.GetAttribute('Language') -in @('404','C04') } | Select-Object -First 1 }
  if ($null -eq $selected) { throw 'No Chinese voice is installed.' }
  $language = if ($selected.GetAttribute('Language') -eq '804') { 'zh-CN' } elseif ($selected.GetAttribute('Language') -eq '404') { 'zh-TW' } else { 'zh-HK' }
  [Console]::Out.WriteLine($selected.GetDescription() + '|' + $language)
} finally {
  [System.Runtime.InteropServices.Marshal]::FinalReleaseComObject($speaker) | Out-Null
}
"#
}

#[cfg(target_os = "windows")]
fn powershell() -> Command {
    use std::os::windows::process::CommandExt;
    let mut command = Command::new("powershell.exe");
    command.creation_flags(0x08000000);
    command
}
