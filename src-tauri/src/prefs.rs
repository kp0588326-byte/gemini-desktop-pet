use serde::{Deserialize, Serialize};
use std::path::PathBuf;
use tauri::{AppHandle, Manager};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct PetPrefs {
    pub size: u32,
    pub pos_x: Option<f64>,
    pub pos_y: Option<f64>,
    pub muted: bool,
    pub volume: f32,
    pub zero_bubble: bool,
    pub dnd: bool,
    pub always_on_top: bool,
    pub low_ram_mode: bool,
    pub random_pool: bool,
    pub affection: u32,
    pub festival_override: String,
    pub edge_hidden: bool,

    // Extra Feature 1: Taskbar Auto-Patrol
    pub patrol_enabled: bool,
    pub patrol_speed: String, // "chill" | "normal" | "lively"

    // Extra Feature 2: Pomodoro & Sedentary Reminder
    pub pomo_focus_min: u32,
    pub pomo_short_break_min: u32,
    pub pomo_long_break_min: u32,
    pub pomo_long_break_every: u32,
    pub pomo_show_pill: bool,
    pub sedentary_enabled: bool,
    pub sedentary_interval_min: u32,

    // Extra Feature 3: Mealtime Animations
    pub meal_enabled: bool,
    pub meal_breakfast: String, // "08:00"
    pub meal_lunch: String,     // "12:00"
    pub meal_tea: String,       // "15:30"
    pub meal_dinner: String,    // "18:30"
    pub meal_night: String,     // "23:00"

    // Notifications
    pub native_notify: bool,
}

impl Default for PetPrefs {
    fn default() -> Self {
        Self {
            size: 132,
            pos_x: None,
            pos_y: None,
            muted: false,
            volume: 0.7,
            zero_bubble: false,
            dnd: false,
            always_on_top: true,
            low_ram_mode: true,
            random_pool: true,
            affection: 0,
            festival_override: "auto".to_string(),
            edge_hidden: false,

            patrol_enabled: true,
            patrol_speed: "normal".to_string(),

            pomo_focus_min: 25,
            pomo_short_break_min: 5,
            pomo_long_break_min: 15,
            pomo_long_break_every: 4,
            pomo_show_pill: true,
            sedentary_enabled: true,
            sedentary_interval_min: 45,

            meal_enabled: true,
            meal_breakfast: "08:00".to_string(),
            meal_lunch: "12:00".to_string(),
            meal_tea: "15:30".to_string(),
            meal_dinner: "18:30".to_string(),
            meal_night: "23:00".to_string(),

            native_notify: true,
        }
    }
}

impl PetPrefs {
    pub fn sanitized(mut self) -> Self {
        self.size = self.size.clamp(72, 200);
        self.volume = self.volume.clamp(0.0, 1.0);
        if !matches!(self.patrol_speed.as_str(), "chill" | "normal" | "lively") {
            self.patrol_speed = "normal".to_string();
        }
        self.pomo_focus_min = self.pomo_focus_min.clamp(1, 180);
        self.pomo_short_break_min = self.pomo_short_break_min.clamp(1, 60);
        self.pomo_long_break_min = self.pomo_long_break_min.clamp(1, 90);
        self.pomo_long_break_every = self.pomo_long_break_every.clamp(2, 8);
        self.sedentary_interval_min = self.sedentary_interval_min.clamp(10, 180);
        self
    }
}

fn prefs_path(app: &AppHandle) -> PathBuf {
    app.path()
        .app_data_dir()
        .unwrap_or_else(|_| PathBuf::from("."))
        .join("pet-prefs.json")
}

#[tauri::command]
pub fn load_prefs(app: AppHandle) -> PetPrefs {
    let path = prefs_path(&app);
    let Ok(raw) = std::fs::read_to_string(&path) else {
        return PetPrefs::default();
    };
    serde_json::from_str::<PetPrefs>(&raw)
        .map(PetPrefs::sanitized)
        .unwrap_or_default()
}

#[tauri::command]
pub fn save_prefs(app: AppHandle, prefs: PetPrefs) -> Result<PetPrefs, String> {
    let clean = prefs.sanitized();
    let path = prefs_path(&app);
    if let Some(parent) = path.parent() {
        std::fs::create_dir_all(parent).map_err(|e| e.to_string())?;
    }
    let tmp = path.with_extension("json.tmp");
    let json = serde_json::to_string_pretty(&clean).map_err(|e| e.to_string())?;
    std::fs::write(&tmp, json).map_err(|e| e.to_string())?;
    // On Windows std::fs::rename fails if destination exists on older FS layers,
    // so remove destination first when needed (still safe because tmp is already flushed).
    if path.exists() {
        let _ = std::fs::remove_file(&path);
    }
    std::fs::rename(&tmp, &path).map_err(|e| e.to_string())?;
    Ok(clean)
}
