pub mod commands;
pub mod db;
pub mod domain;
pub mod parser;

use commands::*;
use std::path::PathBuf;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    env_logger::Builder::from_env(env_logger::Env::default().default_filter_or("info"))
        .init();

    log::info!("Starting Logseq Rewrite...");

    // Initialize database at startup
    let app_dir = dirs::data_local_dir()
        .unwrap_or_else(|| PathBuf::from("."))
        .join("logseq-rewrite");

    std::fs::create_dir_all(&app_dir).expect("Failed to create app data directory");

    let db_path = app_dir.join("logseq.db");
    log::info!("Database path: {:?}", db_path);

    db::init_db(db_path.to_str().unwrap())
        .expect("Failed to initialize database");

    log::info!("Database initialized successfully");

    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![
            get_all_pages,
            get_page,
            create_page,
            get_page_tree,
            create_block,
            update_block,
            delete_block,
            move_block,
            query_backlinks,
            search_blocks,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
