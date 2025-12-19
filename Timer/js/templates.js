/**
 * Templates Module
 * Handles loading and managing column templates
 */
const Templates = {
    templates: [],
    
    /**
     * Load templates from JSON file
     */
    async loadTemplates() {
        try {
            const response = await fetch('js/templates.json');
            if (!response.ok) {
                throw new Error('Failed to load templates');
            }
            this.templates = await response.json();
            return this.templates;
        } catch (e) {
            console.error('Error loading templates:', e);
            // Return default empty template if loading fails
            this.templates = [{
                id: 'default',
                name: 'No Template (Empty Column)',
                timers: []
            }];
            return this.templates;
        }
    },
    
    /**
     * Get all templates
     */
    getAllTemplates() {
        return this.templates;
    },
    
    /**
     * Get template by ID
     */
    getTemplate(templateId) {
        return this.templates.find(t => t.id === templateId);
    }
};
