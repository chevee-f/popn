/**
 * LocalStorage Management Module
 * Handles persistence of columns and timers
 */
const Storage = {
    KEY_COLUMNS: 'gaming_timer_columns',
    KEY_TIMERS: 'gaming_timer_timers',
    KEY_SETTINGS: 'gaming_timer_settings',
    KEY_CATEGORIES: 'gaming_timer_categories',
    KEY_APP_SETTINGS: 'gaming_timer_app_settings',
    KEY_DAILY_TIMERS: 'gaming_timer_daily_timers',
    KEY_DAILY_TIMERS_LAST_DATE: 'gaming_timer_daily_last_date',

    /**
     * Save columns data to localStorage
     */
    saveColumns(columns) {
        try {
            localStorage.setItem(this.KEY_COLUMNS, JSON.stringify(columns));
            return true;
        } catch (e) {
            console.error('Error saving columns:', e);
            return false;
        }
    },

    /**
     * Load columns data from localStorage
     */
    loadColumns() {
        try {
            const data = localStorage.getItem(this.KEY_COLUMNS);
            return data ? JSON.parse(data) : [];
        } catch (e) {
            console.error('Error loading columns:', e);
            return [];
        }
    },

    /**
     * Save timers data to localStorage
     */
    saveTimers(timers) {
        try {
            localStorage.setItem(this.KEY_TIMERS, JSON.stringify(timers));
            return true;
        } catch (e) {
            console.error('Error saving timers:', e);
            return false;
        }
    },

    /**
     * Load timers data from localStorage
     */
    loadTimers() {
        try {
            const data = localStorage.getItem(this.KEY_TIMERS);
            return data ? JSON.parse(data) : {};
        } catch (e) {
            console.error('Error loading timers:', e);
            return {};
        }
    },

    /**
     * Save settings to localStorage
     */
    saveSettings(settings) {
        try {
            localStorage.setItem(this.KEY_SETTINGS, JSON.stringify(settings));
            return true;
        } catch (e) {
            console.error('Error saving settings:', e);
            return false;
        }
    },

    /**
     * Load settings from localStorage (per-column settings)
     */
    loadSettings() {
        try {
            const data = localStorage.getItem(this.KEY_SETTINGS);
            return data ? JSON.parse(data) : {}; // Returns object mapping columnId -> settings
        } catch (e) {
            console.error('Error loading settings:', e);
            return {};
        }
    },

    /**
     * Get settings for a specific column, with defaults
     */
    getColumnSettings(columnId) {
        const allSettings = this.loadSettings();
        return allSettings[columnId] || { maxDueTimers: 3, maxActiveTimers: 5 };
    },

    /**
     * Save settings for a specific column
     */
    saveColumnSettings(columnId, settings) {
        try {
            const allSettings = this.loadSettings();
            allSettings[columnId] = settings;
            localStorage.setItem(this.KEY_SETTINGS, JSON.stringify(allSettings));
            return true;
        } catch (e) {
            console.error('Error saving column settings:', e);
            return false;
        }
    },

    /**
     * Save categories data to localStorage
     */
    saveCategories(categories) {
        try {
            localStorage.setItem(this.KEY_CATEGORIES, JSON.stringify(categories));
            return true;
        } catch (e) {
            console.error('Error saving categories:', e);
            return false;
        }
    },

    /**
     * Load categories data from localStorage
     */
    loadCategories() {
        try {
            const data = localStorage.getItem(this.KEY_CATEGORIES);
            return data ? JSON.parse(data) : [];
        } catch (e) {
            console.error('Error loading categories:', e);
            return [];
        }
    },

    /**
     * Get category by ID
     */
    getCategory(categoryId) {
        const categories = this.loadCategories();
        return categories.find(cat => cat.id === categoryId) || null;
    },

    /**
     * Save app settings (global settings like sound preference)
     */
    saveAppSettings(settings) {
        try {
            localStorage.setItem(this.KEY_APP_SETTINGS, JSON.stringify(settings));
            return true;
        } catch (e) {
            console.error('Error saving app settings:', e);
            return false;
        }
    },

    /**
     * Load app settings (global settings)
     */
    loadAppSettings() {
        try {
            const data = localStorage.getItem(this.KEY_APP_SETTINGS);
            return data ? JSON.parse(data) : { soundType: 'beep', soundEnabled: true };
        } catch (e) {
            console.error('Error loading app settings:', e);
            return { soundType: 'beep', soundEnabled: true };
        }
    },

    /**
     * Save daily timer configurations
     */
    saveDailyTimers(dailyTimers) {
        try {
            localStorage.setItem(this.KEY_DAILY_TIMERS, JSON.stringify(dailyTimers));
            return true;
        } catch (e) {
            console.error('Error saving daily timers:', e);
            return false;
        }
    },

    /**
     * Load daily timer configurations
     */
    loadDailyTimers() {
        try {
            const data = localStorage.getItem(this.KEY_DAILY_TIMERS);
            return data ? JSON.parse(data) : [];
        } catch (e) {
            console.error('Error loading daily timers:', e);
            return [];
        }
    },

    /**
     * Get the last date daily timers were loaded
     */
    getDailyTimersLastDate() {
        try {
            const data = localStorage.getItem(this.KEY_DAILY_TIMERS_LAST_DATE);
            return data || null;
        } catch (e) {
            console.error('Error loading daily timers last date:', e);
            return null;
        }
    },

    /**
     * Save the current date as the last date daily timers were loaded
     */
    saveDailyTimersLastDate(dateString) {
        try {
            localStorage.setItem(this.KEY_DAILY_TIMERS_LAST_DATE, dateString);
            return true;
        } catch (e) {
            console.error('Error saving daily timers last date:', e);
            return false;
        }
    },

    /**
     * Clear all data from localStorage
     */
    clearAll() {
        try {
            localStorage.removeItem(this.KEY_COLUMNS);
            localStorage.removeItem(this.KEY_TIMERS);
            localStorage.removeItem(this.KEY_SETTINGS);
            localStorage.removeItem(this.KEY_CATEGORIES);
            localStorage.removeItem(this.KEY_APP_SETTINGS);
            localStorage.removeItem(this.KEY_DAILY_TIMERS);
            localStorage.removeItem(this.KEY_DAILY_TIMERS_LAST_DATE);
            return true;
        } catch (e) {
            console.error('Error clearing storage:', e);
            return false;
        }
    }
};


