/**
 * Column Module
 * Handles column management and rendering
 */
class ColumnManager {
    constructor() {
        this.columns = [];
    }

    /**
     * Add a new column
     */
    addColumn(name) {
        const column = {
            id: this.generateId(),
            name: name,
            createdAt: new Date().toISOString()
        };
        this.columns.push(column);
        return column;
    }

    /**
     * Remove a column by ID
     */
    removeColumn(columnId) {
        this.columns = this.columns.filter(col => col.id !== columnId);
    }

    /**
     * Get column by ID
     */
    getColumn(columnId) {
        return this.columns.find(col => col.id === columnId);
    }

    /**
     * Get all columns
     */
    getAllColumns() {
        return this.columns;
    }

    /**
     * Update column name
     */
    updateColumn(columnId, name) {
        const column = this.getColumn(columnId);
        if (column) {
            column.name = name;
            return true;
        }
        return false;
    }

    /**
     * Load columns from data
     */
    loadColumns(columnsData) {
        this.columns = columnsData || [];
    }

    /**
     * Generate unique ID
     */
    generateId() {
        return 'col_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
    }

    /**
     * Reorder columns by moving a column from one index to another
     */
    reorderColumns(fromIndex, toIndex) {
        if (fromIndex < 0 || fromIndex >= this.columns.length || 
            toIndex < 0 || toIndex >= this.columns.length) {
            return false;
        }
        
        const column = this.columns.splice(fromIndex, 1)[0];
        this.columns.splice(toIndex, 0, column);
        return true;
    }
}


