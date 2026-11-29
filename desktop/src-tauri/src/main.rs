// 🎄 Merry Catmas 桌面 mini 版：一个透明、无边框、浮在最上层的小窗口，里面是发光的花树
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    tauri::Builder::default()
        .run(tauri::generate_context!())
        .expect("error while running Merry Catmas");
}
