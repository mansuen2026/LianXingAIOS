use std::{
    io::{BufRead, BufReader},
    process::{Command, Stdio},
    thread,
};

use serde::Serialize;
use tauri::{AppHandle, Emitter, State};

use super::WakeWordProcess;

const PROVIDER: &str = "windows-local-speech";
const WAKE_PHRASE: &str = "憐星";

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WakeWordHealth {
    healthy: bool,
    provider: &'static str,
    message: String,
    recognizer: Option<String>,
    microphone: Option<String>,
    local_only: bool,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct WakeWordDetection {
    confidence: f32,
    detected_at: String,
}

#[tauri::command]
pub fn wakeword_health() -> WakeWordHealth {
    #[cfg(not(target_os = "windows"))]
    return WakeWordHealth {
        healthy: false,
        provider: PROVIDER,
        message: "The local wake-word provider currently requires Windows.".into(),
        recognizer: None,
        microphone: None,
        local_only: true,
    };

    #[cfg(target_os = "windows")]
    {
        let script = r#"
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Speech
$recognizers = [System.Speech.Recognition.SpeechRecognitionEngine]::InstalledRecognizers()
$recognizer = $recognizers | Where-Object { $_.Culture.Name -eq 'zh-CN' } | Select-Object -First 1
if ($null -eq $recognizer) {
  $recognizer = $recognizers | Where-Object { $_.Culture.Name -like 'zh-*' } | Select-Object -First 1
}
if ($null -eq $recognizer) { throw 'No local Chinese Windows speech recognizer is installed.' }
[Console]::Out.WriteLine($recognizer.Name)
"#;
        match powershell_output(script) {
            Ok(recognizer) => WakeWordHealth {
                healthy: true,
                provider: PROVIDER,
                message: "Local Chinese recognizer is available; the microphone is verified when listening starts.".into(),
                recognizer: Some(recognizer),
                microphone: Some("System default microphone (verified on start)".into()),
                local_only: true,
            },
            Err(message) => WakeWordHealth {
                healthy: false,
                provider: PROVIDER,
                message,
                recognizer: None,
                microphone: None,
                local_only: true,
            },
        }
    }
}

#[tauri::command]
pub fn wakeword_start(
    app: AppHandle,
    process: State<'_, WakeWordProcess>,
    sensitivity: f32,
    microphone_device_id: String,
) -> Result<(), String> {
    if !(0.5..=0.95).contains(&sensitivity) {
        return Err("Wake-word sensitivity must be between 0.5 and 0.95.".into());
    }
    if microphone_device_id != "default" {
        return Err("Only the system default microphone is supported by this provider.".into());
    }

    #[cfg(not(target_os = "windows"))]
    return Err("The local wake-word provider currently requires Windows.".into());

    #[cfg(target_os = "windows")]
    {
        let script = recognition_script(sensitivity);
        let mut child = Command::new("powershell.exe")
            .args([
                "-NoLogo",
                "-NoProfile",
                "-NonInteractive",
                "-Command",
                &script,
            ])
            .stdin(Stdio::null())
            .stdout(Stdio::piped())
            .stderr(Stdio::piped())
            .spawn()
            .map_err(|_| "Windows local speech recognition could not be started.")?;
        let stdout = child
            .stdout
            .take()
            .ok_or("Wake-word process output could not be opened.")?;
        let stderr = child
            .stderr
            .take()
            .ok_or("Wake-word process diagnostics could not be opened.")?;
        process.replace(child)?;
        let error_app = app.clone();

        thread::spawn(move || {
            for line in BufReader::new(stdout).lines().map_while(Result::ok) {
                let Some(value) = line.strip_prefix("WAKE:") else {
                    continue;
                };
                let Ok(confidence) = value.trim().parse::<f32>() else {
                    continue;
                };
                let _ = app.emit(
                    "wakeword://detected",
                    WakeWordDetection {
                        confidence,
                        detected_at: timestamp(),
                    },
                );
            }
        });
        thread::spawn(move || {
            if BufReader::new(stderr).lines().next().is_some() {
                let _ = error_app.emit(
                    "wakeword://error",
                    "The local wake-word recognizer stopped unexpectedly.",
                );
            }
        });
        Ok(())
    }
}

#[tauri::command]
pub fn wakeword_stop(process: State<'_, WakeWordProcess>) -> Result<(), String> {
    process.stop()
}

#[cfg(target_os = "windows")]
fn recognition_script(sensitivity: f32) -> String {
    format!(
        r#"
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Speech
$recognizers = [System.Speech.Recognition.SpeechRecognitionEngine]::InstalledRecognizers()
$info = $recognizers | Where-Object {{ $_.Culture.Name -eq 'zh-CN' }} | Select-Object -First 1
if ($null -eq $info) {{
  $info = $recognizers | Where-Object {{ $_.Culture.Name -like 'zh-*' }} | Select-Object -First 1
}}
if ($null -eq $info) {{ throw 'No local Chinese Windows speech recognizer is installed.' }}
$engine = New-Object System.Speech.Recognition.SpeechRecognitionEngine($info)
$builder = New-Object System.Speech.Recognition.GrammarBuilder
$builder.Culture = $info.Culture
$builder.Append('{WAKE_PHRASE}')
$grammar = New-Object System.Speech.Recognition.Grammar($builder)
$engine.LoadGrammar($grammar)
$engine.SetInputToDefaultAudioDevice()
try {{
  while ($true) {{
    $result = $engine.Recognize([TimeSpan]::FromMilliseconds(750))
    if ($null -ne $result -and $result.Confidence -ge {sensitivity:.3}) {{
      [Console]::Out.WriteLine('WAKE:' + $result.Confidence.ToString([Globalization.CultureInfo]::InvariantCulture))
      [Console]::Out.Flush()
    }}
  }}
}} finally {{
  $engine.Dispose()
}}
"#
    )
}

#[cfg(target_os = "windows")]
fn powershell_output(script: &str) -> Result<String, String> {
    let output = Command::new("powershell.exe")
        .args([
            "-NoLogo",
            "-NoProfile",
            "-NonInteractive",
            "-Command",
            script,
        ])
        .stdin(Stdio::null())
        .stderr(Stdio::null())
        .output()
        .map_err(|_| "Windows PowerShell is unavailable.")?;
    if !output.status.success() {
        return Err("Local Chinese recognizer or default microphone is unavailable.".into());
    }
    let value = String::from_utf8_lossy(&output.stdout).trim().to_string();
    if value.is_empty() {
        Err("The local Chinese recognizer did not return health information.".into())
    } else {
        Ok(value)
    }
}

fn timestamp() -> String {
    use std::time::{SystemTime, UNIX_EPOCH};
    let milliseconds = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_millis();
    milliseconds.to_string()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    #[cfg(target_os = "windows")]
    fn script_uses_fixed_phrase_and_threshold() {
        let script = recognition_script(0.72);
        assert!(script.contains(WAKE_PHRASE));
        assert!(script.contains("0.720"));
        assert!(!script.contains("Invoke-WebRequest"));
        assert!(!script.contains("Out-File"));
    }
}
