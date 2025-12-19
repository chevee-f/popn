<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Gaming Timer App</title>
    <link rel="stylesheet" href="css/style.css">
    <script src="https://code.jquery.com/jquery-3.7.1.min.js"></script>
</head>
<body>
    <div class="container">
        <!-- Notification Permission Banner -->
        <div id="notification-banner" class="notification-banner" style="display: none;">
            <div class="banner-content">
                <span class="banner-icon">🔔</span>
                <span class="banner-text">Notifications are blocked. Enable them to get alerts when timers finish, even when the tab is in the background.</span>
                <button id="enable-notifications-btn" class="btn btn-primary btn-small">Enable Notifications</button>
                <button id="dismiss-banner-btn" class="btn-banner-dismiss">×</button>
            </div>
        </div>

        <header>
            <h1>Gaming Timer</h1>
            <button id="add-column-btn" class="btn btn-primary">Add Column</button>
        </header>
        
        <div id="columns-container" class="columns-container">
            <!-- Columns will be dynamically added here -->
        </div>
    </div>

    <!-- Modal for adding/editing columns -->
    <div id="column-modal" class="modal">
        <div class="modal-content">
            <span class="close">&times;</span>
            <h2 id="modal-title">Add Column</h2>
            <form id="column-form">
                <label for="column-name">Column Name:</label>
                <input type="text" id="column-name" required>
                
                <div id="template-selection" style="display: none;">
                    <label for="column-template">Template (optional):</label>
                    <select id="column-template">
                        <option value="">Loading templates...</option>
                    </select>
                    <p class="settings-hint">Select a template to automatically add predefined timers to this column.</p>
                </div>
                
                <button type="submit" class="btn btn-primary">Save</button>
            </form>
        </div>
    </div>

    <!-- Modal for adding/editing timers -->
    <div id="timer-modal" class="modal">
        <div class="modal-content">
            <span class="close">&times;</span>
            <h2 id="timer-modal-title">Add Timer</h2>
            <form id="timer-form">
                <label for="timer-label">Label (optional):</label>
                <input type="text" id="timer-label" placeholder="Auto-generated from duration if blank">
                
                <label for="timer-duration">Duration:</label>
                <div class="duration-inputs">
                    <input type="text" id="timer-hours" class="duration-field" placeholder="00" maxlength="2" pattern="[0-9]*">
                    <span class="duration-separator">:</span>
                    <input type="text" id="timer-minutes" class="duration-field" placeholder="00" maxlength="2" pattern="[0-9]*">
                    <span class="duration-separator">:</span>
                    <input type="text" id="timer-seconds" class="duration-field" placeholder="00" maxlength="2" pattern="[0-9]*">
                </div>
                
                <label for="timer-category">Category (optional):</label>
                <select id="timer-category">
                    <option value="">None</option>
                    <!-- Categories will be dynamically added here -->
                </select>
                
                <label for="timer-color">Background Color:</label>
                <input type="color" id="timer-color" value="#4CAF50">
                <p class="settings-hint">Color is used when no category is selected. If a category is selected, the category's color will be used instead.</p>
                
                <input type="hidden" id="timer-column-id">
                <input type="hidden" id="timer-id">
                
                <button type="submit" class="btn btn-primary">Save</button>
            </form>
        </div>
    </div>

    <!-- Modal for notification instructions -->
    <div id="notification-instructions-modal" class="modal">
        <div class="modal-content">
            <span class="close">&times;</span>
            <h2>Enable Browser Notifications</h2>
            <div id="notification-instructions-content">
                <!-- Instructions will be inserted here -->
            </div>
            <div class="modal-footer">
                <button class="btn btn-primary" onclick="App.closeModal($('#notification-instructions-modal'));">Got it!</button>
            </div>
        </div>
    </div>

    <!-- Modal for column settings -->
    <div id="settings-modal" class="modal">
        <div class="modal-content settings-modal-content">
            <span class="close">&times;</span>
            <h2 id="settings-modal-title">Column Settings</h2>
            <div class="settings-two-column">
                <div class="settings-column-left">
                    <form id="settings-form">
                        <label for="max-due-timers">Max Visible Due Timers:</label>
                        <input type="number" id="max-due-timers" min="1" max="50" required>
                        
                        <label for="max-active-timers">Max Visible Active Timers:</label>
                        <input type="number" id="max-active-timers" min="1" max="50" required>
                        
                        <p class="settings-hint">These values determine how many timers are shown before the "Show more" accordion appears for this column.</p>
                        
                        <button type="submit" class="btn btn-primary">Save Settings</button>
                    </form>
                    
                    <div class="settings-divider"></div>
                    
                    <div class="sound-section">
                        <h3>Timer Sound</h3>
                        <p class="settings-hint">Choose the alarm sound that plays when a timer finishes.</p>
                        <label for="sound-enabled">
                            <input type="checkbox" id="sound-enabled" checked> Enable sound notifications
                        </label>
                        <label for="sound-type">Sound Type:</label>
                        <select id="sound-type">
                            <!-- Sound options will be dynamically added here -->
                        </select>
                        <button type="button" id="test-sound-btn" class="btn btn-secondary">Test Sound</button>
                    </div>
                    
                    <div class="settings-divider"></div>
                    
                    <div class="categories-section">
                        <h3>Categories</h3>
                        <p class="settings-hint">Manage categories to organize your timers by color.</p>
                        <div id="categories-list" class="categories-list">
                            <!-- Categories will be dynamically added here -->
                        </div>
                        <button type="button" id="add-category-btn" class="btn btn-secondary">Add Category</button>
                    </div>
                    
                    <div class="settings-actions">
                        <button type="button" id="clear-all-due-timers-btn" class="btn btn-danger">Clear All Due Timers</button>
                    </div>
                </div>
                
                <div class="settings-column-right">
                    <div class="daily-timers-section">
                        <h3>Daily Timers</h3>
                        <p class="settings-hint">Set timers that automatically load and start every day. They will be created in the selected column each morning.</p>
                        <div id="daily-timers-list" class="daily-timers-list">
                            <!-- Daily timers will be dynamically added here -->
                        </div>
                        <button type="button" id="add-daily-timer-btn" class="btn btn-secondary">Add Daily Timer</button>
                    </div>
                </div>
            </div>
        </div>
    </div>
    
    <!-- Modal for adding/editing categories -->
    <div id="category-modal" class="modal">
        <div class="modal-content">
            <span class="close">&times;</span>
            <h2 id="category-modal-title">Add Category</h2>
            <form id="category-form">
                <label for="category-name">Category Name:</label>
                <input type="text" id="category-name" required>
                
                <label for="category-color">Category Color:</label>
                <input type="color" id="category-color" value="#4CAF50">
                
                <input type="hidden" id="category-id">
                
                <button type="submit" class="btn btn-primary">Save</button>
            </form>
        </div>
    </div>

    <!-- Modal for adding/editing daily timers -->
    <div id="daily-timer-modal" class="modal">
        <div class="modal-content">
            <span class="close">&times;</span>
            <h2 id="daily-timer-modal-title">Add Daily Timer</h2>
            <form id="daily-timer-form">
                <label for="daily-timer-label">Label:</label>
                <input type="text" id="daily-timer-label" required>
                
                <label for="daily-timer-time">Target Time:</label>
                <div class="time-inputs">
                    <input type="text" id="daily-timer-hour" class="time-field" placeholder="6" maxlength="2" pattern="[0-9]*" min="1" max="12">
                    <span class="time-separator">:</span>
                    <input type="text" id="daily-timer-minute" class="time-field" placeholder="00" maxlength="2" pattern="[0-9]*" min="0" max="59">
                    <select id="daily-timer-ampm" class="time-ampm">
                        <option value="AM">AM</option>
                        <option value="PM">PM</option>
                    </select>
                </div>
                <p class="settings-hint">The timer will count down to this time each day. If the time has already passed today, it will count down to tomorrow.</p>
                
                <label for="daily-timer-column">Column:</label>
                <select id="daily-timer-column" required>
                    <option value="">Select a column...</option>
                    <!-- Columns will be dynamically added here -->
                </select>
                
                <label for="daily-timer-category">Category (optional):</label>
                <select id="daily-timer-category">
                    <option value="">None</option>
                    <!-- Categories will be dynamically added here -->
                </select>
                
                <label for="daily-timer-color">Background Color:</label>
                <input type="color" id="daily-timer-color" value="#4CAF50">
                <p class="settings-hint">Color is used when no category is selected. If a category is selected, the category's color will be used instead.</p>
                
                <input type="hidden" id="daily-timer-id">
                
                <button type="submit" class="btn btn-primary">Save</button>
            </form>
        </div>
    </div>

    <!-- Load modular JavaScript files -->
    <script src="js/storage.js"></script>
    <script src="js/timer.js"></script>
    <script src="js/column.js"></script>
    <script src="js/templates.js"></script>
    <script src="js/sound.js"></script>
    <script src="js/app.js"></script>
</body>
</html>


