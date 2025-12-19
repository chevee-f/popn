/**
 * Main Application Module
 * Orchestrates columns, timers, and UI interactions
 */
const App = {
    columnManager: null,
    timers: {}, // Map of timerId -> Timer instance
    timerStates: {}, // Track previous states for change detection
    updateInterval: null,
    currentEditingColumnId: null,
    currentEditingTimerId: null,
    lastDurationValue: '', // Track last formatted duration value
    currentSettingsColumnId: null, // Column ID for settings modal
    currentEditingCategoryId: null, // Category ID for category modal
    currentEditingDailyTimerId: null, // Daily timer ID for daily timer modal

    /**
     * Initialize the application
     */
    async init() {
        this.columnManager = new ColumnManager();
        // Load templates
        await Templates.loadTemplates();
        // Initialize sound manager
        SoundManager.init();
        this.loadData();
        this.checkAndLoadDailyTimers(); // Check if it's a new day and load daily timers
        this.setupEventListeners();
        this.renderColumns();
        this.startUpdateLoop();
        this.requestNotificationPermission();
    },

    /**
     * Request notification permission from user
     */
    requestNotificationPermission() {
        if ('Notification' in window) {
            if (Notification.permission === 'default') {
                Notification.requestPermission().then(permission => {
                    this.handleNotificationPermission(permission);
                });
            } else {
                this.handleNotificationPermission(Notification.permission);
            }
        } else {
            // Browser doesn't support notifications
            this.hideNotificationBanner();
        }
    },

    /**
     * Handle notification permission result
     */
    handleNotificationPermission(permission) {
        if (permission === 'granted') {
            this.hideNotificationBanner();
        } else if (permission === 'denied') {
            this.showNotificationBanner();
        } else {
            // Permission is still 'default' - don't show banner yet
            this.hideNotificationBanner();
        }
    },

    /**
     * Show notification banner
     */
    showNotificationBanner() {
        const banner = $('#notification-banner');
        if (banner.length && Notification.permission === 'denied') {
            banner.slideDown(300);
            // Store that we've shown the banner (don't show again in this session)
            sessionStorage.setItem('notificationBannerShown', 'true');
        }
    },

    /**
     * Hide notification banner
     */
    hideNotificationBanner() {
        $('#notification-banner').slideUp(300);
    },

    /**
     * Setup event listeners
     */
    setupEventListeners() {
        // Add column button
        $('#add-column-btn').on('click', () => {
            this.openColumnModal();
        });

        // Column form submission
        $('#column-form').on('submit', (e) => {
            e.preventDefault();
            this.saveColumn();
        });

        // Timer form submission
        $('#timer-form').on('submit', (e) => {
            e.preventDefault();
            this.saveTimer();
        });

        // Settings form submission
        $('#settings-form').on('submit', (e) => {
            e.preventDefault();
            this.saveColumnSettingsForm();
        });

        // Category form submission
        $('#category-form').on('submit', (e) => {
            e.preventDefault();
            this.saveCategory();
        });

        // Duration input fields - auto-advance and numeric only (for both timer and daily timer modals)
        $(document).on('keydown', '.duration-field', (e) => {
            const input = e.target;
            // Allow backspace, delete, arrow keys, tab, etc.
            if ([8, 9, 37, 38, 39, 40, 46].indexOf(e.keyCode) !== -1) {
                return true;
            }
            // Allow Ctrl/Cmd + A, C, V, X
            if (e.ctrlKey || e.metaKey) {
                return true;
            }
            // Allow regular number keys (48-57) and numpad keys (96-105)
            const isRegularNumber = e.keyCode >= 48 && e.keyCode <= 57;
            const isNumpadNumber = e.keyCode >= 96 && e.keyCode <= 105;
            if (!isRegularNumber && !isNumpadNumber) {
                e.preventDefault();
                return false;
            }
        });
        
        $(document).on('input', '.duration-field', (e) => {
            const input = $(e.target);
            let value = input.val().replace(/[^\d]/g, '');
            
            // Limit to 2 digits
            if (value.length > 2) {
                value = value.slice(0, 2);
            }
            
            // Pad with leading zero if single digit and at max length
            if (value.length === 1 && input.val().length >= 1) {
                // Don't auto-pad while typing
            }
            
            input.val(value);
            
            // Auto-advance to next field when 2 digits are entered
            // Only advance within the same modal (timer or daily-timer)
            const modal = input.closest('.modal');
            if (value.length === 2) {
                const fields = modal.find('.duration-field');
                const currentIndex = fields.index(input);
                if (currentIndex < fields.length - 1) {
                    fields.eq(currentIndex + 1).focus().select();
                }
            }
        });
        
        $(document).on('paste', '.duration-field', (e) => {
            // Handle paste - extract digits only
            e.preventDefault();
            const pasted = (e.originalEvent.clipboardData || window.clipboardData).getData('text');
            const digits = pasted.replace(/[^\d]/g, '').slice(0, 2);
            $(e.target).val(digits).trigger('input');
        });

        // Time input fields (for daily timer modal) - numeric only and validation
        $(document).on('keydown', '.time-field', (e) => {
            const input = e.target;
            // Allow backspace, delete, arrow keys, tab, etc.
            if ([8, 9, 37, 38, 39, 40, 46].indexOf(e.keyCode) !== -1) {
                return true;
            }
            // Allow Ctrl/Cmd + A, C, V, X
            if (e.ctrlKey || e.metaKey) {
                return true;
            }
            // Allow regular number keys (48-57) and numpad keys (96-105)
            const isRegularNumber = e.keyCode >= 48 && e.keyCode <= 57;
            const isNumpadNumber = e.keyCode >= 96 && e.keyCode <= 105;
            if (!isRegularNumber && !isNumpadNumber) {
                e.preventDefault();
                return false;
            }
        });

        $(document).on('input', '.time-field', (e) => {
            const input = $(e.target);
            let value = input.val().replace(/[^\d]/g, '');
            
            // Limit to 2 digits
            if (value.length > 2) {
                value = value.slice(0, 2);
            }
            
            input.val(value);
            
            // Validate and auto-advance
            const isHour = input.attr('id') === 'daily-timer-hour';
            const numValue = parseInt(value) || 0;
            
            if (isHour) {
                // Hour: 1-12 (12-hour format)
                if (numValue > 12) {
                    input.val('12');
                } else if (numValue < 1 && value.length > 0) {
                    input.val('1');
                } else if (value.length === 2) {
                    // Auto-advance to minute field
                    $('#daily-timer-minute').focus().select();
                }
            } else {
                // Minute: 0-59
                if (value.length === 2 && numValue > 59) {
                    input.val('59');
                } else if (value.length === 2) {
                    // Auto-advance to AM/PM field
                    $('#daily-timer-ampm').focus();
                }
            }
        });

        $(document).on('paste', '.time-field', (e) => {
            // Handle paste - extract digits only
            e.preventDefault();
            const pasted = (e.originalEvent.clipboardData || window.clipboardData).getData('text');
            const digits = pasted.replace(/[^\d]/g, '').slice(0, 2);
            $(e.target).val(digits).trigger('input');
        });

        // Modal close buttons - handle daily timer modal separately with higher priority
        $(document).on('click', '#daily-timer-modal .close', (e) => {
            e.preventDefault();
            e.stopPropagation();
            e.stopImmediatePropagation();
            this.closeModal($('#daily-timer-modal'));
            return false;
        });
        
        // Other modal close buttons
        $(document).on('click', '.close', (e) => {
            // Skip if already handled by daily timer handler above
            if ($(e.target).closest('#daily-timer-modal').length > 0) {
                return false;
            }
            e.preventDefault();
            e.stopPropagation();
            this.closeModals();
            return false;
        });

        // Close modal on outside click
        $(window).on('click', (e) => {
            const target = $(e.target);
            
            // Don't close if clicking inside modal content
            if (target.closest('.modal-content').length > 0) {
                return;
            }
            
            if (target.hasClass('modal')) {
                // If clicking outside daily timer modal, only close that one (if settings is not open)
                if (target.is('#daily-timer-modal')) {
                    // Only close if settings is not open
                    if (!$('#settings-modal').is(':visible')) {
                        this.closeModal($('#daily-timer-modal'));
                    }
                    e.stopPropagation();
                    return;
                } else {
                    // For other modals, close normally but check for daily timer
                    if (target.is('#settings-modal')) {
                        // If settings is closing and daily timer is open, don't close daily timer
                        this.closeModal($('#settings-modal'));
                        return;
                    }
                    this.closeModals();
                }
            }
            // Close notification instructions modal
            if (target.is('#notification-instructions-modal')) {
                this.closeModal($('#notification-instructions-modal'));
            }
        });

        // Close modal on ESC key
        $(document).on('keydown', (e) => {
            if (e.key === 'Escape' || e.keyCode === 27) {
                // If daily timer modal is open, only close that one
                if ($('#daily-timer-modal').is(':visible')) {
                    this.closeModal($('#daily-timer-modal'));
                } else {
                    this.closeModals();
                }
            }
        });

        // Pause all active timers buttons (using event delegation for dynamically added buttons)
        $(document).on('click', '.pause-all-btn', (e) => {
            e.stopPropagation();
            const columnId = $(e.currentTarget).data('column-id');
            if (columnId) {
                this.pauseAllActiveTimers(columnId);
            }
        });

        // Clear all due timers buttons (using event delegation for dynamically added buttons)
        $(document).on('click', '.clear-all-due-btn', (e) => {
            e.stopPropagation();
            const columnId = $(e.currentTarget).data('column-id');
            if (columnId) {
                this.clearAllDueTimers(columnId);
            }
        });

        // Close notification instructions modal with close button
        $(document).on('click', '#notification-instructions-modal .close', () => {
            this.closeModal($('#notification-instructions-modal'));
        });

        // Request notification permission when user clicks anywhere
        $(document).one('click', () => {
            this.requestNotificationPermission();
        });

        // Enable notifications button
        $('#enable-notifications-btn').on('click', () => {
            this.showNotificationInstructions();
        });

        // Dismiss banner button
        $('#dismiss-banner-btn').on('click', () => {
            this.hideNotificationBanner();
            sessionStorage.setItem('notificationBannerDismissed', 'true');
        });

        // Add category button
        $(document).on('click', '#add-category-btn', () => {
            this.openCategoryModal();
        });

        // Edit category button
        $(document).on('click', '.edit-category-btn', (e) => {
            const categoryId = $(e.target).closest('.category-item').data('category-id');
            this.openCategoryModal(categoryId);
        });

        // Delete category button
        $(document).on('click', '.delete-category-btn', (e) => {
            const categoryId = $(e.target).closest('.category-item').data('category-id');
            this.deleteCategory(categoryId);
        });

        // Category selection change - update color preview
        $(document).on('change', '#timer-category', () => {
            this.updateTimerColorFromCategory();
        });

        // Test sound button
        $(document).on('click', '#test-sound-btn', () => {
            this.testSound();
        });

        // Sound settings change
        $(document).on('change', '#sound-enabled, #sound-type', () => {
            this.saveSoundSettings();
        });

        // Daily timer form submission
        $('#daily-timer-form').on('submit', (e) => {
            e.preventDefault();
            this.saveDailyTimer();
        });

        // Add daily timer button
        $(document).on('click', '#add-daily-timer-btn', () => {
            this.openDailyTimerModal();
        });

        // Edit daily timer button
        $(document).on('click', '.edit-daily-timer-btn', (e) => {
            const dailyTimerId = $(e.target).closest('.daily-timer-item').data('daily-timer-id');
            this.openDailyTimerModal(dailyTimerId);
        });

        // Delete daily timer button
        $(document).on('click', '.delete-daily-timer-btn', (e) => {
            const dailyTimerId = $(e.target).closest('.daily-timer-item').data('daily-timer-id');
            this.deleteDailyTimer(dailyTimerId);
        });

        // Check notification permission status on load
        if ('Notification' in window) {
            this.handleNotificationPermission(Notification.permission);
            
            // Show banner if denied and not dismissed in this session
            if (Notification.permission === 'denied' && 
                !sessionStorage.getItem('notificationBannerDismissed')) {
                setTimeout(() => {
                    this.showNotificationBanner();
                }, 1000); // Show after 1 second
            }
        }
    },

    /**
     * Show instructions for enabling notifications
     */
    showNotificationInstructions() {
        const browser = this.detectBrowser();
        const modal = $('#notification-instructions-modal');
        let instructions = '';

        if (browser === 'Chrome' || browser === 'Edge') {
            instructions = `
                <div class="instructions-browser">
                    <div class="browser-icon">🌐</div>
                    <h3>Chrome / Edge</h3>
                    <ol class="instructions-steps">
                        <li>
                            <span class="step-icon">🔒</span>
                            <span>Click the <strong>lock/padlock icon</strong> in the address bar</span>
                        </li>
                        <li>
                            <span class="step-icon">📋</span>
                            <span>Find <strong>"Notifications"</strong> in the permissions list</span>
                        </li>
                        <li>
                            <span class="step-icon">✅</span>
                            <span>Change it from <strong>"Block"</strong> to <strong>"Allow"</strong></span>
                        </li>
                        <li>
                            <span class="step-icon">🔄</span>
                            <span><strong>Refresh</strong> this page</span>
                        </li>
                    </ol>
                </div>
            `;
        } else if (browser === 'Firefox') {
            instructions = `
                <div class="instructions-browser">
                    <div class="browser-icon">🦊</div>
                    <h3>Firefox</h3>
                    <ol class="instructions-steps">
                        <li>
                            <span class="step-icon">🛡️</span>
                            <span>Click the <strong>shield icon</strong> in the address bar</span>
                        </li>
                        <li>
                            <span class="step-icon">ℹ️</span>
                            <span>Click <strong>"More Information"</strong></span>
                        </li>
                        <li>
                            <span class="step-icon">📑</span>
                            <span>Go to the <strong>"Permissions"</strong> tab</span>
                        </li>
                        <li>
                            <span class="step-icon">🔔</span>
                            <span>Find <strong>"Send Notifications"</strong> and click <strong>"Allow"</strong></span>
                        </li>
                        <li>
                            <span class="step-icon">🔄</span>
                            <span><strong>Refresh</strong> this page</span>
                        </li>
                    </ol>
                </div>
            `;
        } else if (browser === 'Safari') {
            instructions = `
                <div class="instructions-browser">
                    <div class="browser-icon">🧭</div>
                    <h3>Safari</h3>
                    <ol class="instructions-steps">
                        <li>
                            <span class="step-icon">⚙️</span>
                            <span>Go to <strong>Safari > Preferences > Websites</strong></span>
                        </li>
                        <li>
                            <span class="step-icon">📋</span>
                            <span>Select <strong>"Notifications"</strong> in the left sidebar</span>
                        </li>
                        <li>
                            <span class="step-icon">🌐</span>
                            <span>Find <strong>this website</strong> in the list</span>
                        </li>
                        <li>
                            <span class="step-icon">✅</span>
                            <span>Change it to <strong>"Allow"</strong></span>
                        </li>
                        <li>
                            <span class="step-icon">🔄</span>
                            <span><strong>Refresh</strong> this page</span>
                        </li>
                    </ol>
                </div>
            `;
        } else {
            instructions = `
                <div class="instructions-browser">
                    <div class="browser-icon">🌐</div>
                    <h3>Enable Notifications</h3>
                    <ol class="instructions-steps">
                        <li>
                            <span class="step-icon">🔍</span>
                            <span>Look for <strong>notification settings</strong> in your browser's address bar</span>
                        </li>
                        <li>
                            <span class="step-icon">🔒</span>
                            <span>Click the <strong>lock or security icon</strong></span>
                        </li>
                        <li>
                            <span class="step-icon">✅</span>
                            <span>Change notifications from <strong>"Block"</strong> to <strong>"Allow"</strong></span>
                        </li>
                        <li>
                            <span class="step-icon">🔄</span>
                            <span><strong>Refresh</strong> this page</span>
                        </li>
                    </ol>
                </div>
            `;
        }

        $('#notification-instructions-content').html(instructions);
        this.showModal(modal);
    },

    /**
     * Detect browser type
     */
    detectBrowser() {
        const userAgent = navigator.userAgent.toLowerCase();
        if (userAgent.includes('chrome') && !userAgent.includes('edg')) {
            return 'Chrome';
        } else if (userAgent.includes('edg')) {
            return 'Edge';
        } else if (userAgent.includes('firefox')) {
            return 'Firefox';
        } else if (userAgent.includes('safari') && !userAgent.includes('chrome')) {
            return 'Safari';
        }
        return 'Unknown';
    },

    /**
     * Generate a random color for new timers
     * Uses a modern minimalist color palette
     */
    generateRandomColor() {
        // Modern minimalist palette - soft, muted colors with good contrast
        const palette = [
            // Soft blues
            '#6B9BD1', '#7FA8D4', '#95B8DC',
            // Muted greens
            '#7DB46C', '#8DBF7D', '#A0CE92',
            // Warm grays/blues
            '#9BA5B8', '#A8B2C4', '#B5BFD0',
            // Soft purples
            '#A99BC4', '#B5A8CF', '#C2B7D9',
            // Muted teals
            '#6BA5A0', '#7CB5AF', '#8DC5BE',
            // Soft oranges/peaches
            '#D4A082', '#DEB296', '#E8C4AA',
            // Muted pinks
            '#C98A9F', '#D399AB', '#DDA8B7',
            // Soft yellows
            '#D4C47A', '#DED088', '#E8DC96',
            // Dusty rose
            '#C89D9D', '#D2A9A9', '#DCB5B5',
            // Sage greens
            '#8FA68A', '#9DB498', '#ABC2A6'
        ];
        
        // Return a random color from the palette
        return palette[Math.floor(Math.random() * palette.length)];
    },

    /**
     * Parse duration fields (HH, MM, SS) to total minutes
     */
    parseDurationToMinutes() {
        const hours = parseInt($('#timer-hours').val()) || 0;
        const minutes = parseInt($('#timer-minutes').val()) || 0;
        const seconds = parseInt($('#timer-seconds').val()) || 0;
        
        // Return total minutes as decimal (e.g., 10 seconds = 10/60 = 0.167 minutes)
        return (hours * 60) + minutes + (seconds / 60);
    },

    /**
     * Set duration fields from total minutes
     */
    setDurationFromMinutes(totalMinutes) {
        const totalSeconds = Math.round(totalMinutes * 60);
        const hours = Math.floor(totalSeconds / 3600);
        const mins = Math.floor((totalSeconds % 3600) / 60);
        const secs = totalSeconds % 60;
        
        $('#timer-hours').val(hours.toString().padStart(2, '0'));
        $('#timer-minutes').val(mins.toString().padStart(2, '0'));
        $('#timer-seconds').val(secs.toString().padStart(2, '0'));
    },

    /**
     * Get settings for a specific column
     */
    getColumnSettings(columnId) {
        return Storage.getColumnSettings(columnId);
    },

    /**
     * Load data from localStorage
     */
    loadData() {
        // Load columns
        const columnsData = Storage.loadColumns();
        this.columnManager.loadColumns(columnsData);

        // Load timers
        const timersData = Storage.loadTimers();
        for (const timerId in timersData) {
            this.timers[timerId] = Timer.fromJSON(timersData[timerId]);
        }
    },

    /**
     * Save data to localStorage
     */
    saveData() {
        // Save columns
        const columnsData = this.columnManager.getAllColumns();
        Storage.saveColumns(columnsData);

        // Save timers
        const timersData = {};
        for (const timerId in this.timers) {
            timersData[timerId] = this.timers[timerId].toJSON();
        }
        Storage.saveTimers(timersData);
    },

    /**
     * Open column modal
     */
    openColumnModal(columnId = null) {
        this.currentEditingColumnId = columnId;
        const modal = $('#column-modal');
        const form = $('#column-form')[0];
        const templateSelection = $('#template-selection');
        const templateSelect = $('#column-template');
        
        if (columnId) {
            // Editing: hide template selection
            const column = this.columnManager.getColumn(columnId);
            $('#modal-title').text('Edit Column');
            $('#column-name').val(column.name);
            templateSelection.hide();
        } else {
            // Adding: show template selection
            $('#modal-title').text('Add Column');
            form.reset();
            templateSelection.show();
            
            // Populate template dropdown
            templateSelect.empty();
            const templates = Templates.getAllTemplates();
            templates.forEach(template => {
                templateSelect.append(`<option value="${template.id}">${this.escapeHtml(template.name)}</option>`);
            });
        }
        
        this.showModal(modal);
        $('#column-name').focus();
    },

    /**
     * Save column (add or edit)
     */
    saveColumn() {
        const name = $('#column-name').val().trim();
        if (!name) return;

        if (this.currentEditingColumnId) {
            // Editing: just update the name
            this.columnManager.updateColumn(this.currentEditingColumnId, name);
        } else {
            // Adding: create column and optionally apply template
            const newColumn = this.columnManager.addColumn(name);
            const templateId = $('#column-template').val();
            
            // Apply template if selected
            if (templateId) {
                const template = Templates.getTemplate(templateId);
                if (template && template.timers && template.timers.length > 0) {
                    template.timers.forEach(timerData => {
                        this.createTimerFromTemplate(newColumn.id, timerData);
                    });
                }
            }
        }

        this.saveData();
        this.renderColumns();
        this.closeModals();
    },
    
    /**
     * Create a timer from template data
     */
    createTimerFromTemplate(columnId, timerData) {
        const timerId = 'timer_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
        const timer = new Timer(
            timerId,
            columnId,
            timerData.label || '',
            timerData.durationMinutes || 0,
            timerData.backgroundColor || this.generateRandomColor(),
            null,
            null,
            false,
            timerData.categoryId || null
        );
        
        this.timers[timer.id] = timer;
        
        // Auto-start the timer
        timer.start();
    },

    /**
     * Animate column reordering smoothly
     */
    animateColumnReorder(fromIndex, toIndex, callback) {
        const container = $('#columns-container');
        const columns = container.find('.column');
        
        // Remove drag classes immediately
        $('.column').removeClass('dragging drag-over');
        
        // Calculate direction
        const isMovingRight = toIndex > fromIndex;
        
        // Get column width and gap (gap is 20px from CSS)
        const firstCol = columns.eq(0);
        const columnWidth = firstCol.outerWidth();
        const gap = 20; // gap from .columns-container
        const columnWithGap = columnWidth + gap;
        
        // Animate all affected columns
        columns.each((index, element) => {
            const $col = $(element);
            
            if (index === fromIndex) {
                // The dragged column moves to target position
                const distance = (toIndex - fromIndex) * columnWithGap;
                $col.css('transition', 'transform 0.3s ease');
                $col.css('transform', `translateX(${distance}px)`);
            } else if (isMovingRight && index > fromIndex && index <= toIndex) {
                // Columns between from and to move left
                $col.css('transition', 'transform 0.3s ease');
                $col.css('transform', `translateX(-${columnWithGap}px)`);
            } else if (!isMovingRight && index >= toIndex && index < fromIndex) {
                // Columns between to and from move right
                $col.css('transition', 'transform 0.3s ease');
                $col.css('transform', `translateX(${columnWithGap}px)`);
            }
        });
        
        // Wait for animation to complete, then reset and call callback
        setTimeout(() => {
            columns.css('transition', '');
            columns.css('transform', '');
            if (callback) callback();
        }, 300);
    },

    /**
     * Delete column
     */
    deleteColumn(columnId) {
        if (!confirm('Are you sure you want to delete this column? All timers in this column will be deleted.')) {
            return;
        }

        // Remove all timers in this column
        for (const timerId in this.timers) {
            if (this.timers[timerId].columnId === columnId) {
                delete this.timers[timerId];
            }
        }

        this.columnManager.removeColumn(columnId);
        this.saveData();
        this.renderColumns();
    },

    /**
     * Open timer modal
     */
    openTimerModal(columnId, timerId = null) {
        this.currentEditingColumnId = columnId;
        this.currentEditingTimerId = timerId;
        const modal = $('#timer-modal');
        const form = $('#timer-form')[0];
        
        // Populate category dropdown
        this.populateCategoryDropdown();
        
        $('#timer-column-id').val(columnId);
        
        if (timerId && this.timers[timerId]) {
            const timer = this.timers[timerId];
            $('#timer-modal-title').text('Edit Timer');
            $('#timer-label').val(timer.label);
            
            // If timer is running and not done, show remaining time instead of original duration
            let durationToShow = timer.durationMinutes;
            if (!timer.isDone && (timer.startTime !== null || timer.pausedTime !== null)) {
                const remainingMs = timer.getRemainingTime();
                const remainingMinutes = Math.max(0, remainingMs / (60 * 1000));
                durationToShow = remainingMinutes; // Can be fractional (includes seconds)
            }
            
            this.setDurationFromMinutes(durationToShow);
            $('#timer-color').val(timer.backgroundColor);
            $('#timer-category').val(timer.categoryId || '');
            $('#timer-id').val(timerId);
        } else {
            $('#timer-modal-title').text('Add Timer');
            form.reset();
            $('#timer-color').val(this.generateRandomColor());
            $('#timer-category').val('');
            $('#timer-id').val('');
            $('#timer-hours').val('');
            $('#timer-minutes').val('');
            $('#timer-seconds').val('');
            $('#timer-label').val(''); // Clear label for new timer
        }
        
        this.showModal(modal);
        $('#timer-label').focus();
    },

    /**
     * Save timer (add or edit)
     */
    saveTimer() {
        const columnId = $('#timer-column-id').val();
        const timerId = $('#timer-id').val();
        let label = $('#timer-label').val().trim();
        const durationMinutes = this.parseDurationToMinutes();
        const backgroundColor = $('#timer-color').val();
        const categoryId = $('#timer-category').val() || null;

        // Check if at least one field has a value
        const hasHours = $('#timer-hours').val().trim() !== '';
        const hasMinutes = $('#timer-minutes').val().trim() !== '';
        const hasSeconds = $('#timer-seconds').val().trim() !== '';
        
        // Allow timers as short as 1 second (durationMinutes can be fractional)
        const durationSeconds = Math.round(durationMinutes * 60);
        if ((!hasHours && !hasMinutes && !hasSeconds) || durationSeconds < 1) return;

        // Generate default label if blank
        if (!label) {
            const hours = parseInt($('#timer-hours').val()) || 0;
            const minutes = parseInt($('#timer-minutes').val()) || 0;
            const seconds = parseInt($('#timer-seconds').val()) || 0;
            
            // Create label from duration
            const parts = [];
            if (hours > 0) parts.push(`${hours}h`);
            if (minutes > 0) parts.push(`${minutes}m`);
            if (seconds > 0) parts.push(`${seconds}s`);
            
            label = parts.length > 0 ? parts.join(' ') : 'Timer';
        }

        // Get color from category if category is selected
        let finalColor = backgroundColor;
        if (categoryId) {
            const category = Storage.getCategory(categoryId);
            if (category) {
                finalColor = category.color;
            }
        }

        let timer;
        let isNewTimer = false;
        let shouldStart = false;
        let wasDone = false;
        
        if (timerId && this.timers[timerId]) {
            // Update existing timer
            timer = this.timers[timerId];
            wasDone = timer.isDone; // Check if timer was done (being repeated)
            const wasRunning = !timer.isDone && (timer.startTime !== null || timer.pausedTime !== null);
            const originalDuration = timer.durationMinutes;
            
            timer.label = label;
            timer.durationMinutes = durationMinutes;
            timer.durationMs = durationMinutes * 60 * 1000;
            timer.backgroundColor = finalColor;
            timer.categoryId = categoryId;
            
            // If duration changed on a running timer, reset it with new duration
            if (wasRunning && Math.abs(originalDuration - durationMinutes) > 0.01) {
                timer.reset();
                shouldStart = true;
            }
            
            // If it was done, reset and start it
            if (wasDone) {
                timer.repeat(); // Reset the timer and mark as not done
                shouldStart = true;
            }
        } else {
            // Create new timer
            const newTimerId = 'timer_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
            timer = new Timer(newTimerId, columnId, label, durationMinutes, finalColor, null, null, false, categoryId);
            this.timers[newTimerId] = timer;
            isNewTimer = true;
            shouldStart = true;
        }

        // Auto-start new timers and timers that were repeated
        if (shouldStart) {
            timer.start();
        }

        this.saveData();
        this.renderColumns();
        this.closeModals();
    },

    /**
     * Clear all due timers in a column
     */
    clearAllDueTimers(columnId) {
        if (!confirm('Are you sure you want to delete all due timers in this column?')) {
            return;
        }

        let deletedCount = 0;
        for (const timerId in this.timers) {
            const timer = this.timers[timerId];
            if (timer.columnId === columnId && timer.isDone) {
                delete this.timers[timerId];
                delete this.timerStates[timerId];
                deletedCount++;
            }
        }

        if (deletedCount > 0) {
            this.saveData();
            this.renderColumns();
        }
    },

    /**
     * Delete timer
     */
    deleteTimer(timerId) {
        if (confirm('Are you sure you want to delete this timer?')) {
            delete this.timers[timerId];
            delete this.timerStates[timerId];
            this.saveData();
            this.renderColumns();
        }
    },

    /**
     * Start timer
     */
    startTimer(timerId) {
        if (this.timers[timerId]) {
            this.timers[timerId].start();
            this.saveData();
            this.renderColumns();
        }
    },

    /**
     * Pause timer
     */
    pauseTimer(timerId) {
        if (this.timers[timerId]) {
            this.timers[timerId].pause();
            this.saveData();
            this.updateTimerDisplays();
        }
    },
    
    /**
     * Pause/resume all active timers in a column
     */
    pauseAllActiveTimers(columnId) {
        const timers = this.getTimersForColumn(columnId);
        const { activeTimers } = this.sortTimers(timers);
        
        if (activeTimers.length === 0) return;
        
        // Check if all are paused (must have pausedTime and isPaused)
        const allPaused = activeTimers.every(timer => timer.isPaused && timer.pausedTime !== null);
        
        if (allPaused) {
            // Resume all paused timers
            let resumedAny = false;
            activeTimers.forEach(timer => {
                if (timer.isPaused && timer.pausedTime !== null && !timer.isDone) {
                    // Call start() which will resume if paused
                    const wasPaused = timer.isPaused;
                    timer.start();
                    // Check if it actually resumed
                    if (wasPaused && !timer.isPaused) {
                        resumedAny = true;
                    }
                }
            });
            if (resumedAny) {
                this.saveData();
                this.renderColumns();
            }
        } else {
            // Pause all running timers (have startTime, not done, not paused)
            let pausedAny = false;
            activeTimers.forEach(timer => {
                // Only pause timers that are running (have startTime and not paused)
                // Check explicitly for startTime existence and that it's not null/undefined
                if (!timer.isDone && !timer.isPaused && timer.startTime !== null && timer.startTime !== undefined) {
                    // Try to pause - the pause() method will check if it can be paused
                    const wasPaused = timer.isPaused;
                    timer.pause();
                    // Check if it actually paused (pause() returns void, so check state change)
                    if (!wasPaused && timer.isPaused) {
                        pausedAny = true;
                    }
                }
            });
            if (pausedAny) {
                this.saveData();
                // Use renderColumns to update the button state
                this.renderColumns();
            }
        }
    },

    /**
     * Reset timer
     */
    resetTimer(timerId) {
        if (this.timers[timerId]) {
            this.timers[timerId].reset();
            this.saveData();
            this.renderColumns();
        }
    },

    /**
     * Mark timer as done
     */
    markDone(timerId) {
        if (this.timers[timerId]) {
            this.timers[timerId].markDone();
            this.saveData();
            this.renderColumns();
        }
    },

    /**
     * Repeat timer (open edit modal - will save and move to active on save)
     */
    repeatTimer(timerId) {
        if (this.timers[timerId]) {
            const timer = this.timers[timerId];
            // Don't reset or save yet - just open the modal
            // The save will happen when user clicks Save button
            this.openTimerModal(timer.columnId, timerId);
        }
    },

    /**
     * Open column settings modal
     */
    openColumnSettingsModal(columnId) {
        this.currentSettingsColumnId = columnId;
        const column = this.columnManager.getColumn(columnId);
        const settings = this.getColumnSettings(columnId);
        
        $('#settings-modal-title').text(`Settings: ${column ? column.name : 'Column'}`);
        $('#max-due-timers').val(settings.maxDueTimers);
        $('#max-active-timers').val(settings.maxActiveTimers);
        this.loadSoundSettings();
        this.renderDailyTimersList();
        this.renderCategoriesList();
        this.showModal($('#settings-modal'));
    },

    /**
     * Save column settings from form
     */
    saveColumnSettingsForm() {
        if (!this.currentSettingsColumnId) {
            return;
        }

        const maxDueTimers = parseInt($('#max-due-timers').val(), 10);
        const maxActiveTimers = parseInt($('#max-active-timers').val(), 10);

        if (maxDueTimers < 1 || maxActiveTimers < 1) {
            alert('Values must be at least 1');
            return;
        }

        const settings = {
            maxDueTimers: maxDueTimers,
            maxActiveTimers: maxActiveTimers
        };
        
        Storage.saveColumnSettings(this.currentSettingsColumnId, settings);
        this.saveSoundSettings(); // Save sound settings too
        this.renderColumns(); // Re-render to apply new settings
        this.closeModals();
        this.currentSettingsColumnId = null;
    },

    /**
     * Load sound settings and populate UI
     */
    loadSoundSettings() {
        const appSettings = Storage.loadAppSettings();
        const soundSelect = $('#sound-type');
        
        // Populate sound dropdown
        soundSelect.empty();
        const availableSounds = SoundManager.getAvailableSounds();
        availableSounds.forEach(sound => {
            soundSelect.append(`<option value="${sound.id}">${this.escapeHtml(sound.name)}</option>`);
        });
        
        // Set current values
        $('#sound-enabled').prop('checked', appSettings.soundEnabled !== false);
        soundSelect.val(appSettings.soundType || 'beep');
    },

    /**
     * Save sound settings
     */
    saveSoundSettings() {
        const appSettings = {
            soundEnabled: $('#sound-enabled').is(':checked'),
            soundType: $('#sound-type').val() || 'beep'
        };
        Storage.saveAppSettings(appSettings);
    },

    /**
     * Test the selected sound
     */
    testSound() {
        const soundType = $('#sound-type').val() || 'beep';
        SoundManager.playSound(soundType);
    },

    /**
     * Open category modal
     */
    openCategoryModal(categoryId = null) {
        this.currentEditingCategoryId = categoryId;
        const modal = $('#category-modal');
        const form = $('#category-form')[0];
        
        if (categoryId) {
            const category = Storage.getCategory(categoryId);
            if (category) {
                $('#category-modal-title').text('Edit Category');
                $('#category-name').val(category.name);
                $('#category-color').val(category.color);
                $('#category-id').val(categoryId);
            }
        } else {
            $('#category-modal-title').text('Add Category');
            form.reset();
            $('#category-color').val(this.generateRandomColor());
            $('#category-id').val('');
        }
        
        this.showModal(modal);
        $('#category-name').focus();
    },

    /**
     * Save category (add or edit)
     */
    saveCategory() {
        const name = $('#category-name').val().trim();
        const color = $('#category-color').val();
        const categoryId = $('#category-id').val();

        if (!name) {
            alert('Category name is required');
            return;
        }

        const categories = Storage.loadCategories();
        
        if (categoryId) {
            // Editing existing category
            const index = categories.findIndex(cat => cat.id === categoryId);
            if (index !== -1) {
                categories[index].name = name;
                categories[index].color = color;
            }
        } else {
            // Adding new category
            const newCategory = {
                id: 'category_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9),
                name: name,
                color: color
            };
            categories.push(newCategory);
        }

        Storage.saveCategories(categories);
        
        // Update category list in settings modal if it's open
        if ($('#settings-modal').is(':visible')) {
            this.renderCategoriesList();
        }
        
        // Update category dropdown in timer modal if it's open
        if ($('#timer-modal').is(':visible')) {
            this.populateCategoryDropdown();
        }
        
        this.closeModal($('#category-modal'));
        this.currentEditingCategoryId = null;
    },

    /**
     * Delete category
     */
    deleteCategory(categoryId) {
        if (!confirm('Are you sure you want to delete this category? Timers using this category will keep their current color but lose the category association.')) {
            return;
        }

        const categories = Storage.loadCategories();
        const filteredCategories = categories.filter(cat => cat.id !== categoryId);
        Storage.saveCategories(filteredCategories);

        // Remove category from all timers that use it
        for (const timerId in this.timers) {
            if (this.timers[timerId].categoryId === categoryId) {
                this.timers[timerId].categoryId = null;
            }
        }
        this.saveData();

        // Update category list in settings modal if it's open
        if ($('#settings-modal').is(':visible')) {
            this.renderCategoriesList();
        }
        
        // Update category dropdown in timer modal if it's open
        if ($('#timer-modal').is(':visible')) {
            this.populateCategoryDropdown();
        }
        
        // Re-render columns to update timer colors
        this.renderColumns();
    },

    /**
     * Render categories list in settings modal
     */
    renderCategoriesList() {
        const categories = Storage.loadCategories();
        const list = $('#categories-list');
        list.empty();

        if (categories.length === 0) {
            list.html('<div class="empty-state">No categories yet. Click "Add Category" to create one.</div>');
            return;
        }

        categories.forEach(category => {
            const categoryHtml = $(`
                <div class="category-item" data-category-id="${category.id}">
                    <div class="category-color-preview" style="background-color: ${category.color};"></div>
                    <span class="category-name">${this.escapeHtml(category.name)}</span>
                    <div class="category-actions">
                        <button class="btn btn-secondary btn-small edit-category-btn" title="Edit Category">✎</button>
                        <button class="btn btn-danger btn-small delete-category-btn" title="Delete Category">×</button>
                    </div>
                </div>
            `);
            list.append(categoryHtml);
        });
    },

    /**
     * Populate category dropdown in timer modal
     */
    populateCategoryDropdown() {
        const categories = Storage.loadCategories();
        const select = $('#timer-category');
        const currentValue = select.val();
        
        // Keep "None" option
        select.empty().append('<option value="">None</option>');
        
        categories.forEach(category => {
            select.append(`<option value="${category.id}">${this.escapeHtml(category.name)}</option>`);
        });
        
        // Restore previous selection if it still exists
        if (currentValue) {
            select.val(currentValue);
        }
    },

    /**
     * Update timer color from selected category
     */
    updateTimerColorFromCategory() {
        const categoryId = $('#timer-category').val();
        if (categoryId) {
            const category = Storage.getCategory(categoryId);
            if (category) {
                $('#timer-color').val(category.color);
            }
        }
    },

    /**
     * Check if it's a new day and load daily timers if needed
     */
    checkAndLoadDailyTimers() {
        const today = new Date().toDateString(); // Gets date string like "Mon Jan 01 2024"
        const lastDate = Storage.getDailyTimersLastDate();
        
        // If it's a new day (or first time), load daily timers
        if (lastDate !== today) {
            this.loadDailyTimers();
            Storage.saveDailyTimersLastDate(today);
        }
    },

    /**
     * Calculate minutes until target time (hour:minute in 24-hour format)
     * Returns minutes until that time today, or tomorrow if time has passed
     */
    calculateMinutesUntilTime(targetHour, targetMinute) {
        const now = new Date();
        
        // Create target time for today at the specified hour:minute
        const targetToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), targetHour, targetMinute, 0, 0);
        
        // Calculate difference for today
        let diffMs = targetToday.getTime() - now.getTime();
        
        // If the target time has already passed today (or is exactly now), use tomorrow
        if (diffMs <= 0) {
            const targetTomorrow = new Date(
                now.getFullYear(),
                now.getMonth(),
                now.getDate() + 1, // Tomorrow
                targetHour,
                targetMinute,
                0,
                0
            );
            diffMs = targetTomorrow.getTime() - now.getTime();
        }
        
        // Convert to minutes
        const minutes = diffMs / (1000 * 60);
        
        // Ensure we have a positive value
        if (minutes <= 0) {
            console.warn(`⚠️ Calculated negative or zero duration: ${minutes} minutes. Using 1 minute as fallback.`);
            return 1; // Fallback to 1 minute minimum
        }
        
        return minutes;
    },

    /**
     * Load daily timers and create them as active timers
     */
    loadDailyTimers() {
        const dailyTimers = Storage.loadDailyTimers();
        if (dailyTimers.length === 0) {
            console.log('No daily timers configured');
            return; // No daily timers configured
        }

        const columns = this.columnManager.getAllColumns();
        const columnMap = {};
        columns.forEach(col => {
            columnMap[col.id] = col;
        });

        let timersCreated = 0;
        let timersSkipped = 0;

        dailyTimers.forEach(dailyTimer => {
            // Check if column still exists
            if (!columnMap[dailyTimer.columnId]) {
                console.warn(`⚠️ Daily timer "${dailyTimer.label}" references non-existent column (ID: ${dailyTimer.columnId}), skipping`);
                timersSkipped++;
                return;
            }

            // Calculate duration based on target time
            const targetHour = dailyTimer.targetHour !== undefined ? dailyTimer.targetHour : 0;
            const targetMinute = dailyTimer.targetMinute !== undefined ? dailyTimer.targetMinute : 0;
            
            // Debug: Show calculation details
            const now = new Date();
            console.log(`🔍 Calculating for "${dailyTimer.label}":`);
            console.log(`   Current time: ${now.toLocaleTimeString()} (${now.toLocaleDateString()})`);
            console.log(`   Target time: ${targetHour.toString().padStart(2, '0')}:${targetMinute.toString().padStart(2, '0')}`);
            
            const durationMinutes = this.calculateMinutesUntilTime(targetHour, targetMinute);
            
            const hours = Math.floor(durationMinutes / 60);
            const mins = Math.floor(durationMinutes % 60);
            console.log(`   Calculated: ${hours}h ${mins}m (${durationMinutes.toFixed(2)} minutes)`);
            console.log('');

            if (durationMinutes <= 0) {
                console.warn(`⚠️ Daily timer "${dailyTimer.label}" has invalid duration (${durationMinutes} minutes), skipping`);
                timersSkipped++;
                return;
            }

            // Create timer from daily timer config
            const timerId = 'timer_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
            
            // Get color from category if available
            let finalColor = dailyTimer.backgroundColor || this.generateRandomColor();
            if (dailyTimer.categoryId) {
                const category = Storage.getCategory(dailyTimer.categoryId);
                if (category) {
                    finalColor = category.color;
                }
            }

            const timer = new Timer(
                timerId,
                dailyTimer.columnId,
                dailyTimer.label,
                durationMinutes,
                finalColor,
                null,
                null,
                false,
                dailyTimer.categoryId || null
            );
            
            this.timers[timer.id] = timer;
            
            // Auto-start the timer
            timer.start();
            
            timersCreated++;
            console.log(`✅ Created daily timer: "${dailyTimer.label}" (${Math.floor(durationMinutes / 60)}h ${Math.floor(durationMinutes % 60)}m) in column "${columnMap[dailyTimer.columnId].name}"`);
        });

        // Save after creating all daily timers
        if (timersCreated > 0) {
            this.saveData();
            this.renderColumns();
            console.log(`📊 Created ${timersCreated} daily timer(s), skipped ${timersSkipped}`);
        } else if (timersSkipped > 0) {
            console.warn(`⚠️ No timers created. ${timersSkipped} timer(s) were skipped. Check the warnings above.`);
        }
    },

    /**
     * Convert 24-hour to 12-hour format
     */
    convertTo12Hour(hour24) {
        if (hour24 === 0) return { hour: 12, ampm: 'AM' };
        if (hour24 === 12) return { hour: 12, ampm: 'PM' };
        if (hour24 < 12) return { hour: hour24, ampm: 'AM' };
        return { hour: hour24 - 12, ampm: 'PM' };
    },

    /**
     * Convert 12-hour to 24-hour format
     */
    convertTo24Hour(hour12, ampm) {
        if (ampm === 'AM') {
            if (hour12 === 12) return 0;
            return hour12;
        } else { // PM
            if (hour12 === 12) return 12;
            return hour12 + 12;
        }
    },

    /**
     * Open daily timer modal
     */
    openDailyTimerModal(dailyTimerId = null) {
        this.currentEditingDailyTimerId = dailyTimerId;
        const modal = $('#daily-timer-modal');
        const form = $('#daily-timer-form')[0];
        
        // Populate column dropdown
        const columnSelect = $('#daily-timer-column');
        columnSelect.empty().append('<option value="">Select a column...</option>');
        const columns = this.columnManager.getAllColumns();
        columns.forEach(column => {
            columnSelect.append(`<option value="${column.id}">${this.escapeHtml(column.name)}</option>`);
        });
        
        // Populate category dropdown
        this.populateDailyTimerCategoryDropdown();
        
        // Determine default column (for new daily timers)
        let defaultColumnId = null;
        console.log('🔍 Opening daily timer modal - currentSettingsColumnId:', this.currentSettingsColumnId, 'dailyTimerId:', dailyTimerId);
        if (!dailyTimerId && this.currentSettingsColumnId) {
            // Check if the column still exists
            const columnExists = columns.some(col => col.id === this.currentSettingsColumnId);
            if (columnExists) {
                defaultColumnId = this.currentSettingsColumnId;
                console.log(`✅ Setting default column to: ${this.currentSettingsColumnId}`);
            } else {
                console.warn(`⚠️ Column ${this.currentSettingsColumnId} no longer exists`);
            }
        } else if (!dailyTimerId) {
            console.warn('⚠️ No currentSettingsColumnId available for default');
        }
        
        if (dailyTimerId) {
            const dailyTimers = Storage.loadDailyTimers();
            const dailyTimer = dailyTimers.find(dt => dt.id === dailyTimerId);
            if (dailyTimer) {
                $('#daily-timer-modal-title').text('Edit Daily Timer');
                $('#daily-timer-label').val(dailyTimer.label);
                // Convert 24-hour to 12-hour format
                const targetHour = dailyTimer.targetHour !== undefined ? dailyTimer.targetHour : 6;
                const targetMinute = dailyTimer.targetMinute !== undefined ? dailyTimer.targetMinute : 0;
                const time12 = this.convertTo12Hour(targetHour);
                $('#daily-timer-hour').val(time12.hour.toString());
                $('#daily-timer-minute').val(targetMinute.toString().padStart(2, '0'));
                $('#daily-timer-ampm').val(time12.ampm);
                $('#daily-timer-column').val(dailyTimer.columnId);
                $('#daily-timer-category').val(dailyTimer.categoryId || '');
                $('#daily-timer-color').val(dailyTimer.backgroundColor);
                $('#daily-timer-id').val(dailyTimerId);
            }
        } else {
            $('#daily-timer-modal-title').text('Add Daily Timer');
            // Don't use form.reset() as it clears the select - set values manually
            $('#daily-timer-label').val('');
            $('#daily-timer-color').val(this.generateRandomColor());
            $('#daily-timer-category').val('');
            $('#daily-timer-id').val('');
            // Set default time to 6:00 AM
            $('#daily-timer-hour').val('6');
            $('#daily-timer-minute').val('00');
            $('#daily-timer-ampm').val('AM');
            
            // Set default column immediately (before showing modal)
            if (defaultColumnId) {
                // Force set the value
                columnSelect.val(defaultColumnId).trigger('change');
                const checkVal = columnSelect.val();
                console.log(`🔍 Attempted to set default column to: ${defaultColumnId}, actual value: ${checkVal}`);
                if (checkVal === defaultColumnId) {
                    console.log(`✅ Default column successfully set to: ${defaultColumnId}`);
                } else {
                    console.error(`❌ Failed to set default column. Expected: ${defaultColumnId}, Got: ${checkVal}`);
                }
            } else {
                console.warn('⚠️ No default column - currentSettingsColumnId:', this.currentSettingsColumnId);
            }
        }
        
        this.showModal(modal);
        
        // Force set default column after modal is shown (multiple attempts to ensure it works)
        if (!dailyTimerId && defaultColumnId) {
            // Immediate check
            setTimeout(() => {
                if (columnSelect.val() !== defaultColumnId) {
                    columnSelect.val(defaultColumnId);
                    console.log(`🔄 Retry 1: Set default column to: ${defaultColumnId}`);
                }
            }, 50);
            
            // Second attempt
            setTimeout(() => {
                if (columnSelect.val() !== defaultColumnId) {
                    columnSelect.val(defaultColumnId);
                    console.log(`🔄 Retry 2: Set default column to: ${defaultColumnId}`);
                }
            }, 150);
            
            // Final attempt
            setTimeout(() => {
                const finalVal = columnSelect.val();
                if (finalVal !== defaultColumnId) {
                    columnSelect.val(defaultColumnId);
                    console.log(`🔄 Retry 3: Set default column to: ${defaultColumnId}, final value: ${columnSelect.val()}`);
                } else {
                    console.log(`✅ Default column confirmed: ${finalVal}`);
                }
            }, 300);
        }
        
        $('#daily-timer-label').focus();
    },

    /**
     * Populate category dropdown in daily timer modal
     */
    populateDailyTimerCategoryDropdown() {
        const categories = Storage.loadCategories();
        const select = $('#daily-timer-category');
        const currentValue = select.val();
        
        select.empty().append('<option value="">None</option>');
        
        categories.forEach(category => {
            select.append(`<option value="${category.id}">${this.escapeHtml(category.name)}</option>`);
        });
        
        if (currentValue) {
            select.val(currentValue);
        }
    },

    /**
     * Parse daily timer time fields (12-hour format with AM/PM)
     */
    parseDailyTimerTime() {
        const hour12 = parseInt($('#daily-timer-hour').val()) || 12;
        const minute = parseInt($('#daily-timer-minute').val()) || 0;
        const ampm = $('#daily-timer-ampm').val() || 'AM';
        
        // Validate hour (1-12) and minute (0-59)
        const validHour12 = Math.max(1, Math.min(12, hour12));
        const validMinute = Math.max(0, Math.min(59, minute));
        
        // Convert to 24-hour format
        const hour24 = this.convertTo24Hour(validHour12, ampm);
        
        return { hour: hour24, minute: validMinute };
    },

    /**
     * Save daily timer (add or edit)
     */
    saveDailyTimer() {
        const label = $('#daily-timer-label').val().trim();
        const { hour, minute } = this.parseDailyTimerTime();
        const columnId = $('#daily-timer-column').val();
        const categoryId = $('#daily-timer-category').val() || null;
        const backgroundColor = $('#daily-timer-color').val();
        const dailyTimerId = $('#daily-timer-id').val();

        if (!label) {
            alert('Label is required');
            return;
        }

        if (!columnId) {
            alert('Please select a column');
            return;
        }

        const dailyTimers = Storage.loadDailyTimers();
        
        if (dailyTimerId) {
            // Editing existing daily timer
            const index = dailyTimers.findIndex(dt => dt.id === dailyTimerId);
            if (index !== -1) {
                dailyTimers[index] = {
                    id: dailyTimerId,
                    label: label,
                    targetHour: hour,
                    targetMinute: minute,
                    columnId: columnId,
                    categoryId: categoryId,
                    backgroundColor: backgroundColor
                };
            }
        } else {
            // Adding new daily timer
            const newDailyTimer = {
                id: 'daily_timer_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9),
                label: label,
                targetHour: hour,
                targetMinute: minute,
                columnId: columnId,
                categoryId: categoryId,
                backgroundColor: backgroundColor
            };
            dailyTimers.push(newDailyTimer);
        }

        Storage.saveDailyTimers(dailyTimers);
        
        // Update daily timers list in settings modal if it's open
        if ($('#settings-modal').is(':visible')) {
            this.renderDailyTimersList();
        }
        
        // Close only the daily timer modal, not settings
        const dailyTimerModal = $('#daily-timer-modal');
        if (dailyTimerModal.is(':visible')) {
            this.closeModal(dailyTimerModal);
        }
        this.currentEditingDailyTimerId = null;
    },

    /**
     * Delete daily timer
     */
    deleteDailyTimer(dailyTimerId) {
        if (!confirm('Are you sure you want to delete this daily timer?')) {
            return;
        }

        const dailyTimers = Storage.loadDailyTimers();
        const filteredDailyTimers = dailyTimers.filter(dt => dt.id !== dailyTimerId);
        Storage.saveDailyTimers(filteredDailyTimers);

        // Update daily timers list in settings modal if it's open
        if ($('#settings-modal').is(':visible')) {
            this.renderDailyTimersList();
        }
    },

    /**
     * Render daily timers list in settings modal
     */
    renderDailyTimersList() {
        const dailyTimers = Storage.loadDailyTimers();
        const list = $('#daily-timers-list');
        list.empty();

        if (dailyTimers.length === 0) {
            list.html('<div class="empty-state">No daily timers configured. Click "Add Daily Timer" to create one.</div>');
            return;
        }

        const columns = this.columnManager.getAllColumns();
        const columnMap = {};
        columns.forEach(col => {
            columnMap[col.id] = col;
        });

        dailyTimers.forEach(dailyTimer => {
            const column = columnMap[dailyTimer.columnId];
            const columnName = column ? column.name : 'Unknown Column';
            
            // Format target time (e.g., "06:00" or "18:30")
            const targetHour = dailyTimer.targetHour !== undefined ? dailyTimer.targetHour : 6;
            const targetMinute = dailyTimer.targetMinute !== undefined ? dailyTimer.targetMinute : 0;
            const timeString = `${targetHour.toString().padStart(2, '0')}:${targetMinute.toString().padStart(2, '0')}`;
            
            const dailyTimerHtml = $(`
                <div class="daily-timer-item" data-daily-timer-id="${dailyTimer.id}">
                    <div class="daily-timer-info">
                        <div class="daily-timer-label">${this.escapeHtml(dailyTimer.label)}</div>
                        <div class="daily-timer-details">
                            <span>${timeString}</span>
                            <span>•</span>
                            <span>${this.escapeHtml(columnName)}</span>
                        </div>
                    </div>
                    <div class="daily-timer-actions">
                        <button class="btn btn-secondary btn-small edit-daily-timer-btn" title="Edit Daily Timer">✎</button>
                        <button class="btn btn-danger btn-small delete-daily-timer-btn" title="Delete Daily Timer">×</button>
                    </div>
                </div>
            `);
            list.append(dailyTimerHtml);
        });
    },

    /**
     * Close all modals
     */
    /**
     * Show a modal with transition
     */
    showModal($modal) {
        if ($modal.length) {
            $modal.css('display', 'block');
            // Trigger reflow to ensure display is applied
            $modal[0].offsetHeight;
            setTimeout(() => {
                $modal.addClass('show');
            }, 10);
        }
    },

    /**
     * Close a single modal with transition
     */
    closeModal($modal) {
        if (!$modal || !$modal.length) return;
        
        const modalId = $modal.attr('id');
        const settingsModal = $('#settings-modal');
        const isSettingsOpen = settingsModal.length > 0 && settingsModal.is(':visible');
        
        console.log(`🔴 closeModal called for: ${modalId}, settings open: ${isSettingsOpen}`);
        
        // If closing daily timer modal and settings is open, only close daily timer
        if (modalId === 'daily-timer-modal' && isSettingsOpen) {
            console.log('✅ Only closing daily timer modal, keeping settings open');
            $modal.removeClass('show');
            setTimeout(() => {
                $modal.css('display', 'none');
            }, 300);
            return; // Don't close settings modal
        }
        
        // Close the modal normally
        $modal.removeClass('show');
        setTimeout(() => {
            $modal.css('display', 'none');
        }, 300); // Wait for transition to complete
    },

    closeModals() {
        $('.modal').each((index, modal) => {
            const $modal = $(modal);
            const modalId = $modal.attr('id');
            
            // Don't close daily timer modal if settings modal is open
            if (modalId === 'daily-timer-modal') {
                // Only close daily timer modal if settings is NOT open
                if (!$('#settings-modal').is(':visible')) {
                    this.closeModal($modal);
                }
                return; // Skip this modal
            }
            
            // Close all other modals
            this.closeModal($modal);
        });
        this.currentEditingColumnId = null;
        this.currentEditingTimerId = null;
        // Don't clear currentSettingsColumnId if settings modal is still open
        if (!$('#settings-modal').is(':visible')) {
            this.currentSettingsColumnId = null;
        }
        this.currentEditingCategoryId = null;
        // Don't clear daily timer ID if settings is still open
        if (!$('#settings-modal').is(':visible')) {
            this.currentEditingDailyTimerId = null;
        }
    },

    /**
     * Render all columns
     */
    renderColumns() {
        // Save accordion states before re-rendering
        const openAccordions = this.getOpenAccordionStates();
        
        const container = $('#columns-container');
        container.empty();

        const columns = this.columnManager.getAllColumns();
        
        if (columns.length === 0) {
            container.html('<div class="empty-state">No columns yet. Click "Add Column" to get started!</div>');
            return;
        }

        columns.forEach(column => {
            const columnHtml = this.renderColumn(column);
            container.append(columnHtml);
        });

        // Setup column event listeners
        this.setupColumnEventListeners();
        
        // Restore accordion states after re-rendering
        this.restoreAccordionStates(openAccordions);
    },

    /**
     * Render a single column
     */
    renderColumn(column) {
        const timers = this.getTimersForColumn(column.id);
        const { overdueTimers, activeTimers } = this.sortTimers(timers);
        
        // Check if all active timers are paused (must have pausedTime and isPaused)
        let allPaused = false;
        if (activeTimers.length > 0) {
            allPaused = activeTimers.every(timer => timer.isPaused && timer.pausedTime !== null);
        }

        const columnHtml = $(`
            <div class="column" data-column-id="${column.id}">
                <div class="column-header" draggable="true">
                    <h2>${this.escapeHtml(column.name)}</h2>
                    <div class="column-actions">
                        <button class="btn btn-primary btn-small add-timer-btn" data-column-id="${column.id}" title="Add Timer">+</button>
                        <button class="btn btn-secondary btn-small column-settings-btn" data-column-id="${column.id}" title="Column Settings">⚙</button>
                        <div class="column-actions-divider"></div>
                        <button class="btn btn-danger btn-small edit-column-btn" data-column-id="${column.id}" title="Edit Column">✎</button>
                        <button class="btn btn-danger btn-small delete-column-btn" data-column-id="${column.id}" title="Delete Column">×</button>
                    </div>
                </div>
                <div class="column-content">
                    <div class="section">
                        <div class="section-header due">
                            <span class="section-header-icon">⏰</span>
                            <span>Due Timers</span>
                            <span class="section-header-count">${overdueTimers.length}</span>
                            ${overdueTimers.length > 0 ? `<button class="btn btn-secondary btn-small clear-all-due-btn" data-column-id="${column.id}" title="Clear All Due Timers">× All</button>` : ''}
                        </div>
                        <div class="timers-list overdue-timers">
                            ${overdueTimers.length > 0 ? this.renderTimerSection(overdueTimers, 'due', this.getColumnSettings(column.id).maxDueTimers, column.id) : '<div class="empty-state">No due timers</div>'}
                        </div>
                    </div>
                    <div class="section-divider"></div>
                    <div class="section">
                        <div class="section-header active">
                            <span class="section-header-icon">▶</span>
                            <span>Active Timers</span>
                            <span class="section-header-count">${activeTimers.length}</span>
                            ${activeTimers.length > 0 ? `<button class="btn btn-secondary btn-small pause-all-btn ${allPaused ? 'resume-all' : ''}" data-column-id="${column.id}" title="${allPaused ? 'Resume All Active' : 'Pause All Active'}">${allPaused ? '▶ All' : '⏸ All'}</button>` : ''}
                        </div>
                        <div class="timers-list active-timers">
                            ${activeTimers.length > 0 ? this.renderTimerSection(activeTimers, 'active', this.getColumnSettings(column.id).maxActiveTimers, column.id) : '<div class="empty-state">No active timers</div>'}
                        </div>
                    </div>
                </div>
            </div>
        `);

        return columnHtml;
    },

    /**
     * Render timer section with top N visible and rest in accordion
     */
    renderTimerSection(timers, sectionType, topCount = 5, columnId = null) {
        const topTimers = timers.slice(0, topCount);
        const remainingTimers = timers.slice(topCount);
        // Create stable ID based on column ID and section type
        const sectionId = columnId ? `section-${columnId}-${sectionType}` : `section-${sectionType}-${Math.random().toString(36).substr(2, 9)}`;
        
        let html = topTimers.map(t => this.renderTimer(t)).join('');
        
        if (remainingTimers.length > 0) {
            html += `
                <div class="accordion-wrapper">
                    <button class="accordion-toggle" onclick="App.toggleAccordion('${sectionId}')">
                        <span>Show ${remainingTimers.length} more timer${remainingTimers.length > 1 ? 's' : ''}</span>
                        <span class="accordion-icon">▼</span>
                    </button>
                    <div class="accordion-content" id="${sectionId}" style="display: none;">
                        ${remainingTimers.map(t => this.renderTimer(t)).join('')}
                    </div>
                </div>
            `;
        }
        
        return html;
    },

    /**
     * Get current open accordion states
     */
    getOpenAccordionStates() {
        const openAccordions = {};
        $('.accordion-content').each((index, element) => {
            const $accordion = $(element);
            if ($accordion.is(':visible')) {
                openAccordions[$accordion.attr('id')] = true;
            }
        });
        return openAccordions;
    },

    /**
     * Restore accordion states after re-rendering
     */
    restoreAccordionStates(openAccordions) {
        for (const accordionId in openAccordions) {
            const accordion = $(`#${accordionId}`);
            if (accordion.length && openAccordions[accordionId]) {
                accordion.css('display', 'block');
                const toggle = accordion.prev('.accordion-toggle');
                const icon = toggle.find('.accordion-icon');
                const textSpan = toggle.find('span:first');
                icon.text('▲');
                if (textSpan.length) {
                    textSpan.text(textSpan.text().replace('Show', 'Hide'));
                }
            }
        }
    },

    /**
     * Toggle accordion visibility
     */
    toggleAccordion(sectionId) {
        const accordion = $(`#${sectionId}`);
        const toggle = accordion.prev('.accordion-toggle');
        const icon = toggle.find('.accordion-icon');
        const textSpan = toggle.find('span:first');
        
        if (accordion.is(':visible')) {
            accordion.slideUp(200);
            icon.text('▼');
            textSpan.text(textSpan.text().replace('Hide', 'Show'));
        } else {
            accordion.slideDown(200);
            icon.text('▲');
            textSpan.text(textSpan.text().replace('Show', 'Hide'));
        }
    },

    /**
     * Render a single timer
     */
    renderTimer(timer) {
        const isDone = timer.isDone;
        // If done, show 00:00, otherwise show remaining time
        const formattedTime = isDone ? '00:00' : timer.getFormattedRemainingTime();
        const remaining = timer.getRemainingTime();
        const isOverdue = timer.isOverdue();
        const isActive = timer.isActive();
        const isPaused = timer.isPaused;
        const timeClass = isDone ? 'overdue' : 'active';
        
        // Check if timer is low (1 minute or less) and not done
        const isLow = !isDone && remaining > 0 && remaining <= 60000; // 1 minute = 60000ms
        const warningClass = isLow ? 'timer-warning' : '';

        let buttons = '';
        if (isDone) {
            // Due timers: repeat and delete
            buttons = `
                <button class="btn-control btn-repeat" onclick="App.repeatTimer('${timer.id}')" title="Repeat">↻</button>
                <button class="btn-control btn-delete" onclick="App.deleteTimer('${timer.id}')" title="Delete">×</button>
            `;
        } else {
            // Active timers: pause/resume, edit, and done
            const pauseResumeButton = isPaused 
                ? `<button class="btn-control btn-play" onclick="App.startTimer('${timer.id}')" title="Resume">▶</button>`
                : `<button class="btn-control btn-pause" onclick="App.pauseTimer('${timer.id}')" title="Pause">⏸</button>`;
            buttons = `
                ${pauseResumeButton}
                <button class="btn-control btn-edit" onclick="App.openTimerModal('${timer.columnId}', '${timer.id}')" title="Edit">✎</button>
                <button class="btn-control btn-done" onclick="App.markDone('${timer.id}')" title="Done">✓</button>
            `;
        }
        
        // Get color from category if available, otherwise use backgroundColor
        let baseColor = timer.backgroundColor;
        if (timer.categoryId) {
            const category = Storage.getCategory(timer.categoryId);
            if (category) {
                baseColor = category.color;
            }
        }

        // Calculate warning background color (red tint when low)
        let bgColor = baseColor;
        if (isLow) {
            // Convert hex to RGB and add red tint
            const hex = baseColor.replace('#', '');
            const r = Math.min(255, parseInt(hex.substr(0, 2), 16) + 100);
            const g = Math.max(0, parseInt(hex.substr(2, 2), 16) - 20);
            const b = Math.max(0, parseInt(hex.substr(4, 2), 16) - 20);
            bgColor = `rgb(${r}, ${g}, ${b})`;
        }

        // Calculate progress percentage
        let progressPercent = 0;
        if (isDone) {
            // If done, show 100% progress
            progressPercent = 100;
        } else if (timer.startTime || timer.pausedTime) {
            const elapsed = timer.getElapsedTime();
            progressPercent = Math.min(100, Math.max(0, (elapsed / timer.durationMs) * 100));
        }

        return `
            <div class="timer-item ${warningClass}" style="background-color: ${bgColor};" data-timer-id="${timer.id}">
                <div class="timer-progress-bar">
                    <div class="timer-progress-fill" style="width: ${progressPercent}%;"></div>
                </div>
                <div class="timer-content">
                    <div class="timer-label" title="${this.escapeHtml(timer.label)}">${this.escapeHtml(timer.label)}</div>
                    <div class="timer-display ${timeClass}">${formattedTime}</div>
                    <div class="timer-actions">
                        ${buttons}
                    </div>
                </div>
            </div>
        `;
    },

    /**
     * Get all timers for a column
     */
    getTimersForColumn(columnId) {
        const timers = [];
        for (const timerId in this.timers) {
            if (this.timers[timerId].columnId === columnId) {
                timers.push(this.timers[timerId]);
            }
        }
        return timers;
    },

    /**
     * Sort timers into overdue (done) and active
     */
    sortTimers(timers) {
        const overdueTimers = [];
        const activeTimers = [];

        timers.forEach(timer => {
            if (timer.isDone) {
                overdueTimers.push(timer);
            } else {
                // Include all non-done timers in active section
                activeTimers.push(timer);
            }
        });

        // Sort overdue by most overdue first
        overdueTimers.sort((a, b) => {
            return a.getRemainingTime() - b.getRemainingTime();
        });

        // Sort active by least remaining time first
        activeTimers.sort((a, b) => {
            return a.getRemainingTime() - b.getRemainingTime();
        });

        return { overdueTimers, activeTimers };
    },

    /**
     * Setup event listeners for dynamically rendered columns
     */
    setupColumnEventListeners() {
        // Prevent buttons from triggering drag
        $('.column-header button').on('mousedown', (e) => {
            e.stopPropagation();
        });

        // Prevent dragging when clicking buttons
        $('.column-header button').on('dragstart', (e) => {
            e.preventDefault();
            e.stopPropagation();
            return false;
        });

        // Drag and drop handlers
        let draggedColumn = null;
        let draggedColumnIndex = -1;
        let currentDragOverColumn = null; // Track which column currently has drag-over

        $('.column-header').on('dragstart', (e) => {
            // Don't start drag if clicking on a button
            if ($(e.target).is('button') || $(e.target).closest('button').length) {
                e.preventDefault();
                return false;
            }
            
            draggedColumn = $(e.currentTarget).closest('.column');
            draggedColumnIndex = draggedColumn.index();
            draggedColumn.addClass('dragging');
            currentDragOverColumn = null; // Reset drag-over tracking
            // Set cursor to move during drag
            $('body').css('cursor', 'move');
            e.originalEvent.dataTransfer.effectAllowed = 'move';
            e.originalEvent.dataTransfer.setData('text/html', draggedColumn.html());
            e.originalEvent.dataTransfer.setData('text/plain', draggedColumn.data('column-id'));
        });

        $('.column-header').on('dragend', (e) => {
            $('.column').removeClass('dragging drag-over');
            currentDragOverColumn = null;
            // Reset cursor
            $('body').css('cursor', '');
        });

        $('.column').on('dragover', (e) => {
            e.preventDefault();
            e.originalEvent.dataTransfer.dropEffect = 'move';
            
            const targetColumn = $(e.currentTarget);
            // Only update if target changed and it's not the dragged column
            if (!targetColumn.is(draggedColumn) && !targetColumn.is(currentDragOverColumn)) {
                $('.column').removeClass('drag-over');
                targetColumn.addClass('drag-over');
                currentDragOverColumn = targetColumn;
            }
        });

        $('.column').on('dragleave', (e) => {
            // Only remove drag-over if we're actually leaving the column (not just moving to a child element)
            const relatedTarget = e.relatedTarget || e.originalEvent.relatedTarget;
            const $currentTarget = $(e.currentTarget);
            
            // Check if we're leaving the column entirely, not just moving to a child
            if (!relatedTarget || !$currentTarget[0].contains(relatedTarget)) {
                $currentTarget.removeClass('drag-over');
                if (currentDragOverColumn && currentDragOverColumn.is($currentTarget)) {
                    currentDragOverColumn = null;
                }
            }
        });

        $('.column').on('drop', (e) => {
            e.preventDefault();
            e.stopPropagation();
            
            const targetColumn = $(e.currentTarget);
            const targetColumnIndex = targetColumn.index();
            const savedDraggedColumn = draggedColumn;
            const savedDraggedColumnIndex = draggedColumnIndex;
            
            if (draggedColumn && draggedColumnIndex !== targetColumnIndex) {
                // Reorder columns in the ColumnManager
                this.columnManager.reorderColumns(draggedColumnIndex, targetColumnIndex);
                
                // Animate columns to new positions before re-rendering
                this.animateColumnReorder(savedDraggedColumnIndex, targetColumnIndex, () => {
                    // Save and re-render after animation completes
                    this.saveData();
                    this.renderColumns();
                });
            }
            
            // Clean up drag state
            $('.column').removeClass('dragging drag-over');
            $('body').css('cursor', ''); // Reset cursor
            draggedColumn = null;
            draggedColumnIndex = -1;
            
            return false;
        });

        // Add timer buttons
        $('.add-timer-btn').on('click', (e) => {
            const columnId = $(e.target).data('column-id');
            this.openTimerModal(columnId);
        });

        // Edit column buttons
        $('.edit-column-btn').on('click', (e) => {
            const columnId = $(e.target).data('column-id');
            this.openColumnModal(columnId);
        });

        // Delete column buttons
        $('.delete-column-btn').on('click', (e) => {
            const columnId = $(e.target).data('column-id');
            this.deleteColumn(columnId);
        });

        // Column settings buttons
        $('.column-settings-btn').on('click', (e) => {
            const columnId = $(e.target).data('column-id');
            this.openColumnSettingsModal(columnId);
        });

        // Clear all due timers button
        $('#clear-all-due-timers-btn').on('click', () => {
            if (this.currentSettingsColumnId) {
                this.clearAllDueTimers(this.currentSettingsColumnId);
            }
        });
    },

    /**
     * Start the update loop to refresh timer displays
     */
    startUpdateLoop() {
        // Update every second
        this.updateInterval = setInterval(() => {
            this.updateTimerDisplays();
            this.updatePageTitle();
        }, 1000);
    },

    /**
     * Update page title based on nearest active/overdue timer
     */
    updatePageTitle() {
        let nearestTimer = null;
        let nearestTime = Infinity;

        // Find the nearest active or overdue timer
        for (const timerId in this.timers) {
            const timer = this.timers[timerId];
            if (!timer.isDone && (timer.startTime || timer.pausedTime)) {
                const remaining = timer.getRemainingTime();
                if (remaining >= 0 && remaining < nearestTime) {
                    nearestTime = remaining;
                    nearestTimer = timer;
                }
            }
        }

        // Update title with timer info if found
        if (nearestTimer && nearestTime < Infinity) {
            const formatted = nearestTimer.getFormattedRemainingTime();
            const isOverdue = nearestTimer.isOverdue();
            document.title = isOverdue 
                ? `⚠ ${formatted} - ${nearestTimer.label} - Gaming Timer`
                : `${formatted} - ${nearestTimer.label} - Gaming Timer`;
        } else {
            document.title = 'Gaming Timer';
        }
    },

    /**
     * Update timer displays without full re-render
     */
    updateTimerDisplays() {
        let needsReRender = false;

        // Check for state changes that require re-sorting
        for (const timerId in this.timers) {
            const timer = this.timers[timerId];
            const wasDone = this.timerStates[timerId]?.wasDone || false;
            
            // Auto-mark as done if timer reached 0 and is not already done
            if (!timer.isDone && timer.isOverdue() && (timer.startTime || timer.pausedTime)) {
                timer.markDone();
                needsReRender = true;
                // Show notification when timer finishes
                this.showTimerNotification(timer);
            }
            
            const isDone = timer.isDone;
            
            // If done state changed, need to re-render to move between sections
            if (isDone !== wasDone) {
                needsReRender = true;
            }

            // Update state tracking
            if (!this.timerStates[timerId]) {
                this.timerStates[timerId] = {};
            }
            this.timerStates[timerId].wasDone = isDone;
        }
        
        // Save if any timers were marked as done
        if (needsReRender) {
            this.saveData();
        }

        // If state changed, do full re-render
        if (needsReRender) {
            this.renderColumns();
            return;
        }

        // Otherwise, just update displays
        $('.timer-item').each((index, element) => {
            const timerId = $(element).data('timer-id');
            if (timerId && this.timers[timerId]) {
                const timer = this.timers[timerId];
                const isDone = timer.isDone;
                // If done, show 00:00, otherwise show remaining time
                const formattedTime = isDone ? '00:00' : timer.getFormattedRemainingTime();
                const remaining = timer.getRemainingTime();
                const isActive = timer.isActive();
                const isPaused = timer.isPaused;
                const timeClass = isDone ? 'overdue' : 'active';

                // Check if timer is low (1 minute or less) and not done
                const isLow = !isDone && remaining > 0 && remaining <= 60000; // 1 minute = 60000ms

                // Update display
                const display = $(element).find('.timer-display');
                display.text(formattedTime);
                display.removeClass('overdue active').addClass(timeClass);

                // Update progress bar
                let progressPercent = 0;
                if (isDone) {
                    // If done, show 100% progress
                    progressPercent = 100;
                } else if (timer.startTime || timer.pausedTime) {
                    const elapsed = timer.getElapsedTime();
                    progressPercent = Math.min(100, Math.max(0, (elapsed / timer.durationMs) * 100));
                }
                const progressFill = $(element).find('.timer-progress-fill');
                if (progressFill.length) {
                    progressFill.css('width', progressPercent + '%');
                }

                // Update warning class and background color
                const timerItem = $(element);
                timerItem.removeClass('timer-warning');
                
                // Get color from category if available, otherwise use backgroundColor
                let baseColor = timer.backgroundColor;
                if (timer.categoryId) {
                    const category = Storage.getCategory(timer.categoryId);
                    if (category) {
                        baseColor = category.color;
                    }
                }
                
                let bgColor = baseColor;
                if (isLow) {
                    timerItem.addClass('timer-warning');
                    // Calculate warning background color (red tint)
                    const hex = baseColor.replace('#', '');
                    const r = Math.min(255, parseInt(hex.substr(0, 2), 16) + 100);
                    const g = Math.max(0, parseInt(hex.substr(2, 2), 16) - 20);
                    const b = Math.max(0, parseInt(hex.substr(4, 2), 16) - 20);
                    bgColor = `rgb(${r}, ${g}, ${b})`;
                }
                timerItem.css('background-color', bgColor);

                // Update buttons
                const actions = $(element).find('.timer-actions');
                if (isDone) {
                    // Due timers: repeat and delete
                    actions.html(`
                        <button class="btn-control btn-repeat" onclick="App.repeatTimer('${timerId}')" title="Repeat">↻</button>
                        <button class="btn-control btn-delete" onclick="App.deleteTimer('${timerId}')" title="Delete">×</button>
                    `);
                } else {
                    // Active timers: pause/resume, edit, and done
                    const pauseResumeButton = isPaused 
                        ? `<button class="btn-control btn-play" onclick="App.startTimer('${timerId}')" title="Resume">▶</button>`
                        : `<button class="btn-control btn-pause" onclick="App.pauseTimer('${timerId}')" title="Pause">⏸</button>`;
                    actions.html(`
                        ${pauseResumeButton}
                        <button class="btn-control btn-edit" onclick="App.openTimerModal('${timer.columnId}', '${timerId}')" title="Edit">✎</button>
                        <button class="btn-control btn-done" onclick="App.markDone('${timerId}')" title="Done">✓</button>
                    `);
                }
            }
        });

        // Periodically save state
        if (Math.random() < 0.1) { // 10% chance per update
            this.saveData();
        }
    },

    /**
     * Show notification when timer finishes
     */
    showTimerNotification(timer) {
        // Play sound if enabled
        const appSettings = Storage.loadAppSettings();
        if (appSettings.soundEnabled !== false) {
            const soundType = appSettings.soundType || 'beep';
            // Play sound 3 times with 500ms interval for alarm effect
            SoundManager.playAlarm(soundType, 3, 500);
        }

        // Browser notification (works even when tab is in background)
        if ('Notification' in window && Notification.permission === 'granted') {
            try {
                const notification = new Notification('Timer Finished!', {
                    body: `${timer.label} has completed`,
                    icon: 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><rect width="64" height="64" fill="%23' + timer.backgroundColor.substring(1) + '"/><text x="32" y="40" font-size="32" text-anchor="middle" fill="white">⏰</text></svg>',
                    badge: 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><rect width="32" height="32" fill="%23ff4444"/></svg>',
                    tag: `timer-${timer.id}`, // Prevent duplicate notifications
                    requireInteraction: false
                });
                
                // Auto-close notification after 5 seconds
                setTimeout(() => {
                    notification.close();
                }, 5000);
                
                // Handle click on notification
                notification.onclick = () => {
                    window.focus();
                    notification.close();
                };
            } catch (e) {
                console.error('Error showing browser notification:', e);
            }
        }
        
        // Visual notification in the page (when tab is active)
        if (document.visibilityState === 'visible') {
            const notification = $(`
                <div class="timer-notification" style="background-color: ${timer.backgroundColor};">
                    <div class="notification-content">
                        <div class="notification-label">${this.escapeHtml(timer.label)}</div>
                        <div class="notification-message">Timer Finished!</div>
                    </div>
                    <button class="notification-close" onclick="$(this).parent().remove()">×</button>
                </div>
            `);
            
            // Add to body
            $('body').append(notification);
            
            // Animate in
            setTimeout(() => {
                notification.addClass('show');
            }, 10);
            
            // Auto-remove after 5 seconds
            setTimeout(() => {
                notification.removeClass('show');
                setTimeout(() => {
                    notification.remove();
                }, 300);
            }, 5000);
        }
        
        // Update page title to show timer finished
        const originalTitle = document.title.split(' - ')[0] || 'Gaming Timer';
        document.title = `⏰ ${timer.label} Finished! - ${originalTitle}`;
        
        // Flash the timer item in the UI when tab becomes visible
        const timerItem = $(`.timer-item[data-timer-id="${timer.id}"]`);
        if (timerItem.length) {
            timerItem.addClass('timer-finished-flash');
            setTimeout(() => {
                timerItem.removeClass('timer-finished-flash');
            }, 2000);
        }
    },

    /**
     * Escape HTML to prevent XSS
     */
    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    },

    /**
     * Test helper: Force reload daily timers (for testing purposes)
     * Call this from browser console: App.testReloadDailyTimers()
     * OR use the simpler: App.addDailyTimers()
     */
    testReloadDailyTimers() {
        return this.addDailyTimers();
    },

    /**
     * Simple helper: Add daily timers NOW (for testing)
     * Call this from browser console: App.addDailyTimers()
     */
    addDailyTimers() {
        const dailyTimers = Storage.loadDailyTimers();
        
        if (dailyTimers.length === 0) {
            console.error('❌ No daily timers configured!');
            console.log('');
            console.log('📝 To add a daily timer:');
            console.log('   1. Click the ⚙ (settings) button on any column');
            console.log('   2. Scroll to "Daily Timers" section');
            console.log('   3. Click "Add Daily Timer"');
            console.log('   4. Fill in the form and save');
            console.log('   5. Then run this command again: App.addDailyTimers()');
            return false;
        }
        
        console.log(`🔄 Creating ${dailyTimers.length} daily timer(s)...`);
        console.log('');
        
        // Count timers before
        const timersBefore = Object.keys(this.timers).length;
        
        // Manually trigger daily timer load (this will log details)
        this.loadDailyTimers();
        
        // Count timers after
        const timersAfter = Object.keys(this.timers).length;
        const timersCreated = timersAfter - timersBefore;
        
        console.log('');
        console.log(`📊 Result: Created ${timersCreated} new timer(s)`);
        console.log(`📊 Total timers now: ${timersAfter}`);
        console.log('');
        
        if (timersCreated > 0) {
            console.log('✅ SUCCESS! Check your columns - the timers should now be visible!');
            console.log('   If you don\'t see them, try: App.renderColumns()');
            return true;
        } else {
            console.error('❌ No timers were created!');
            console.log('');
            console.log('🔍 Possible issues:');
            console.log('   - Column IDs in daily timers may not exist');
            console.log('   - Check the warnings above for details');
            console.log('');
            console.log('💡 Run this to see details: App.testShowDailyTimerStatus()');
            return false;
        }
    },

    /**
     * Test helper: Show current daily timer status (for testing purposes)
     * Call this from browser console: App.testShowDailyTimerStatus()
     */
    testShowDailyTimerStatus() {
        const dailyTimers = Storage.loadDailyTimers();
        const lastDate = Storage.getDailyTimersLastDate();
        const today = new Date().toDateString();
        const columns = this.columnManager.getAllColumns();
        const columnMap = {};
        columns.forEach(col => {
            columnMap[col.id] = col;
        });
        
        console.log('=== Daily Timer Status ===');
        console.log('Today:', today);
        console.log('Last loaded date:', lastDate || 'Never');
        console.log('Will reload on next page load?', lastDate !== today);
        console.log('Configured daily timers:', dailyTimers.length);
        console.log('');
        
        if (dailyTimers.length === 0) {
            console.warn('⚠️ No daily timers configured!');
            console.log('   To add one: Open column settings → Daily Timers → Add Daily Timer');
            return;
        }
        
        dailyTimers.forEach((dt, index) => {
            const targetTime = `${String(dt.targetHour || 0).padStart(2, '0')}:${String(dt.targetMinute || 0).padStart(2, '0')}`;
            const duration = this.calculateMinutesUntilTime(dt.targetHour || 0, dt.targetMinute || 0);
            const hours = Math.floor(duration / 60);
            const mins = Math.floor(duration % 60);
            const column = columnMap[dt.columnId];
            const columnName = column ? column.name : '❌ COLUMN NOT FOUND';
            const columnStatus = column ? '✅' : '❌';
            
            console.log(`${index + 1}. "${dt.label}"`);
            console.log(`   Target Time: ${targetTime}`);
            console.log(`   Will countdown: ${hours}h ${mins}m`);
            console.log(`   Column: ${columnStatus} ${columnName}`);
            console.log(`   Column ID: ${dt.columnId}`);
            console.log('');
        });
        
        console.log('💡 To force reload timers, run: App.testReloadDailyTimers()');
    },

    /**
     * Debug helper: Show all current timers and their states
     * Call this from browser console: App.debugShowAllTimers()
     */
    debugShowAllTimers() {
        console.log('=== All Timers Debug ===');
        console.log(`Total timers: ${Object.keys(this.timers).length}`);
        console.log('');
        
        const columns = this.columnManager.getAllColumns();
        const columnMap = {};
        columns.forEach(col => {
            columnMap[col.id] = col;
        });
        
        let activeCount = 0;
        let doneCount = 0;
        
        for (const timerId in this.timers) {
            const timer = this.timers[timerId];
            const column = columnMap[timer.columnId];
            const columnName = column ? column.name : 'UNKNOWN COLUMN';
            const status = timer.isDone ? 'DONE' : (timer.startTime ? 'ACTIVE' : 'NOT STARTED');
            
            if (!timer.isDone) activeCount++;
            else doneCount++;
            
            console.log(`Timer: "${timer.label}"`);
            console.log(`  ID: ${timer.id}`);
            console.log(`  Column: ${columnName} (${timer.columnId})`);
            console.log(`  Status: ${status}`);
            console.log(`  Duration: ${timer.durationMinutes} minutes`);
            console.log(`  Remaining: ${timer.getFormattedRemainingTime()}`);
            console.log(`  Start Time: ${timer.startTime ? timer.startTime.toLocaleTimeString() : 'null'}`);
            console.log('');
        }
        
        console.log(`Summary: ${activeCount} active, ${doneCount} done`);
        
        // Check if timers are in the DOM
        const timerElements = $('.timer-item');
        console.log(`Timer elements in DOM: ${timerElements.length}`);
        
        if (Object.keys(this.timers).length > 0 && timerElements.length === 0) {
            console.warn('⚠️ Timers exist in memory but not in DOM! Try running: App.renderColumns()');
        }
    },

    /**
     * Debug helper: Test time calculation for a specific time
     * Call this from browser console: App.testTimeCalculation(6, 0)
     */
    testTimeCalculation(targetHour, targetMinute) {
        const now = new Date();
        const minutes = this.calculateMinutesUntilTime(targetHour, targetMinute);
        const hours = Math.floor(minutes / 60);
        const mins = Math.floor(minutes % 60);
        const secs = Math.floor((minutes % 1) * 60);
        
        console.log('=== Time Calculation Test ===');
        console.log(`Current time: ${now.toLocaleString()}`);
        console.log(`Target time: ${targetHour.toString().padStart(2, '0')}:${targetMinute.toString().padStart(2, '0')}`);
        console.log(`Minutes until target: ${minutes.toFixed(2)}`);
        console.log(`Formatted: ${hours}h ${mins}m ${secs}s`);
        console.log(`Display format: ${hours.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`);
        
        // Show what the timer would display
        const totalSeconds = Math.floor(minutes * 60);
        const displayHours = Math.floor(totalSeconds / 3600);
        const displayMins = Math.floor((totalSeconds % 3600) / 60);
        const displaySecs = totalSeconds % 60;
        console.log(`Timer display: ${displayHours.toString().padStart(2, '0')}:${displayMins.toString().padStart(2, '0')}:${displaySecs.toString().padStart(2, '0')}`);
    }
};

// Initialize app when DOM is ready
$(document).ready(() => {
    App.init();
});

