mod approval;
mod codex_execution;
mod deepseek;
mod project_intelligence;
mod system_information;
mod wakeword;
mod whisper;
mod windows_tts;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let app = tauri::Builder::default()
        .manage(approval::ApprovalRegistry::default())
        .manage(codex_execution::CodexProcessRegistry::default())
        .manage(deepseek::ActiveRequests::default())
        .manage(project_intelligence::ProjectAccessState::default())
        .manage(whisper::ActiveTranscriptions::default())
        .manage(wakeword::WakeWordProcess::default())
        .manage(windows_tts::WindowsTtsProcess::default())
        .plugin(tauri_plugin_sql::Builder::default().build())
        .invoke_handler(tauri::generate_handler![
            deepseek::commands::deepseek_chat,
            deepseek::commands::deepseek_health,
            deepseek::commands::deepseek_cancel,
            whisper::commands::whisper_health,
            whisper::commands::whisper_transcribe,
            whisper::commands::whisper_cancel,
            wakeword::commands::wakeword_health,
            wakeword::commands::wakeword_start,
            wakeword::commands::wakeword_stop,
            windows_tts::windows_tts_health,
            windows_tts::windows_tts_speak,
            windows_tts::windows_tts_stop,
            project_intelligence::commands::project_access_set_root,
            project_intelligence::commands::project_access_get_root,
            project_intelligence::commands::project_access_clear_root,
            project_intelligence::commands::project_scan,
            project_intelligence::commands::project_task_summary,
            project_intelligence::commands::project_repository_status,
            approval::commands::approval_create,
            approval::commands::approval_get,
            approval::commands::approval_list,
            approval::commands::approval_approve,
            approval::commands::approval_reject,
            approval::commands::approval_cancel,
            approval::commands::approval_supersede,
            approval::commands::approval_clear_completed,
            codex_execution::commands::codex_health,
            codex_execution::commands::codex_execute,
            codex_execution::commands::codex_cancel,
            codex_execution::commands::codex_execution_status,
            system_information::system_information
        ])
        .build(tauri::generate_context!())
        .expect("error while building LianXing AI OS");
    app.run(|app_handle, event| {
        if matches!(
            event,
            tauri::RunEvent::ExitRequested { .. } | tauri::RunEvent::Exit
        ) {
            use tauri::Manager;
            app_handle
                .state::<codex_execution::CodexProcessRegistry>()
                .cancel_all();
            let _ = app_handle.state::<wakeword::WakeWordProcess>().stop();
            app_handle.state::<windows_tts::WindowsTtsProcess>().stop();
        }
    });
}
