use serde::Serialize;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SystemInformation {
    application_version: &'static str,
    backend_version: &'static str,
    platform: &'static str,
    tauri_version: &'static str,
    node_version: Option<&'static str>,
}

#[tauri::command]
pub fn system_information() -> SystemInformation {
    SystemInformation {
        application_version: env!("CARGO_PKG_VERSION"),
        backend_version: env!("CARGO_PKG_VERSION"),
        platform: std::env::consts::OS,
        tauri_version: "2",
        node_version: None,
    }
}
