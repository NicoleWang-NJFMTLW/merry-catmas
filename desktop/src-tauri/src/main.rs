// 🎄 Merry Catmas 桌面 mini 版：一个透明、无边框、浮在最上层的小窗口，里面是发光的花树
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_updater::Builder::new().build())   // 自动更新：检查 GitHub 上有没有新版本
        .plugin(tauri_plugin_process::init())                     // 更新装好后重新打开
        .run(tauri::generate_context!())
        .expect("error while running Merry Catmas");
}
