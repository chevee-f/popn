/**
 * Timer Module
 * Handles individual timer logic and state
 */
class Timer {
    constructor(id, columnId, label, durationMinutes, backgroundColor, startTime = null, pausedTime = null, isDone = false, categoryId = null) {
        this.id = id;
        this.columnId = columnId;
        this.label = label;
        this.durationMinutes = durationMinutes;
        this.durationMs = durationMinutes * 60 * 1000;
        this.backgroundColor = backgroundColor;
        this.categoryId = categoryId;
        this.startTime = startTime ? new Date(startTime) : null;
        this.pausedTime = pausedTime;
        this.isPaused = pausedTime !== null;
        this.isCompleted = false;
        this.isDone = isDone;
        
        // Ensure isPaused is correctly set based on pausedTime
        if (this.pausedTime !== null && this.pausedTime !== undefined) {
            this.isPaused = true;
        }
    }

    /**
     * Start the timer
     */
    start() {
        if (this.isCompleted) {
            // Reset if completed
            this.startTime = new Date();
            this.pausedTime = null;
            this.isPaused = false;
            this.isCompleted = false;
        } else if (this.isPaused && this.pausedTime) {
            // Resume from paused time
            const elapsed = this.pausedTime;
            this.startTime = new Date(Date.now() - elapsed);
            this.pausedTime = null;
            this.isPaused = false;
        } else if (!this.startTime) {
            // Start new timer
            this.startTime = new Date();
            this.isPaused = false;
        }
    }

    /**
     * Pause the timer
     */
    pause() {
        if (this.startTime && !this.isPaused && !this.isCompleted) {
            this.pausedTime = Date.now() - this.startTime.getTime();
            this.isPaused = true;
        }
    }

    /**
     * Reset the timer
     */
    reset() {
        this.startTime = null;
        this.pausedTime = null;
        this.isPaused = false;
        this.isCompleted = false;
    }

    /**
     * Mark timer as done
     */
    markDone() {
        this.isDone = true;
    }

    /**
     * Repeat timer (move back to active)
     */
    repeat() {
        this.isDone = false;
        this.reset();
    }

    /**
     * Get remaining time in milliseconds
     */
    getRemainingTime() {
        // If timer is done, always return 0
        if (this.isDone) {
            return 0;
        }

        if (!this.startTime && !this.pausedTime) {
            return this.durationMs;
        }

        if (this.isPaused && this.pausedTime) {
            return Math.max(0, this.durationMs - this.pausedTime);
        }

        if (this.startTime) {
            const elapsed = Date.now() - this.startTime.getTime();
            const remaining = this.durationMs - elapsed;
            return Math.max(0, remaining);
        }

        return this.durationMs;
    }

    /**
     * Get elapsed time in milliseconds
     */
    getElapsedTime() {
        if (!this.startTime && !this.pausedTime) {
            return 0;
        }

        if (this.isPaused && this.pausedTime) {
            return this.pausedTime;
        }

        if (this.startTime) {
            return Date.now() - this.startTime.getTime();
        }

        return 0;
    }

    /**
     * Check if timer is overdue
     */
    isOverdue() {
        if (!this.startTime && !this.pausedTime) {
            return false;
        }
        return this.getRemainingTime() <= 0;
    }

    /**
     * Check if timer is active (running and not overdue)
     */
    isActive() {
        return (this.startTime || this.pausedTime) && !this.isPaused && !this.isOverdue();
    }

    /**
     * Format time as MM:SS or HH:MM:SS
     */
    formatTime(ms) {
        const totalSeconds = Math.floor(ms / 1000);
        const hours = Math.floor(totalSeconds / 3600);
        const minutes = Math.floor((totalSeconds % 3600) / 60);
        const seconds = totalSeconds % 60;

        if (hours > 0) {
            return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
        }
        return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
    }

    /**
     * Get formatted remaining time
     */
    getFormattedRemainingTime() {
        const remaining = this.getRemainingTime();
        return this.formatTime(remaining);
    }

    /**
     * Convert timer to plain object for storage
     */
    toJSON() {
        return {
            id: this.id,
            columnId: this.columnId,
            label: this.label,
            durationMinutes: this.durationMinutes,
            backgroundColor: this.backgroundColor,
            categoryId: this.categoryId,
            startTime: this.startTime ? this.startTime.toISOString() : null,
            pausedTime: this.pausedTime,
            isPaused: this.isPaused,
            isCompleted: this.isCompleted,
            isDone: this.isDone
        };
    }

    /**
     * Create Timer instance from JSON
     */
    static fromJSON(data) {
        const timer = new Timer(
            data.id,
            data.columnId,
            data.label,
            data.durationMinutes,
            data.backgroundColor,
            data.startTime,
            data.pausedTime,
            data.isDone || false,
            data.categoryId || null
        );
        // Ensure isPaused is correctly set - prioritize pausedTime over the saved isPaused flag
        if (data.pausedTime !== null && data.pausedTime !== undefined) {
            timer.isPaused = true;
        } else {
            timer.isPaused = data.isPaused || false;
        }
        timer.isCompleted = data.isCompleted || false;
        return timer;
    }
}


