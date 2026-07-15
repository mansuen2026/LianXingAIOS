mod deepseek;
mod whisper;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .manage(deepseek::ActiveRequests::default())
        .manage(whisper::ActiveTranscriptions::default())
        .plugin(tauri_plugin_sql::Builder::default().build())
        .invoke_handler(tauri::generate_handler![
            deepseek::commands::deepseek_chat,
            deepseek::commands::deepseek_health,
            deepseek::commands::deepseek_cancel,
            whisper::commands::whisper_health,
            whisper::commands::whisper_transcribe,
            whisper::commands::whisper_cancel
        ])
        .run(tauri::generate_context!())
        .expect("error while running LianXing AI OS");
}
