
/**
 * NOVEXION - Language Manager
 * Supports Japanese and English.
 */

const LanguageManager = {
    currentLanguage: "ja",
    translations: {},

    async init() {
        const savedLanguage = localStorage.getItem("novexion-language");

        this.currentLanguage =
            savedLanguage === "en" ? "en" : "ja";

        await this.loadTranslations();
        this.updateButton();
        this.applyTranslations();

        document.addEventListener("componentsLoaded", async () => {
            await this.loadTranslations();
            this.applyTranslations();
        });
    },

    async loadTranslations() {
        try {
            const response = await fetch(
                `/locales/${this.currentLanguage}.json`
            );

            if (!response.ok) {
                throw new Error("Translation file could not be loaded.");
            }

            this.translations = await response.json();

        } catch (error) {
            console.error("Language loading error:", error);
        }
    },

    getTranslation(key) {
        return key.split(".").reduce(
            (object, part) => object?.[part],
            this.translations
        );
    },

    applyTranslations() {
        document.querySelectorAll("[data-i18n]").forEach(element => {
            const key = element.dataset.i18n;
            const translation = this.getTranslation(key);

            if (translation !== undefined) {
                element.textContent = translation;
            }
        });

        document.documentElement.lang = this.currentLanguage;
    },

    async toggle() {
        this.currentLanguage =
            this.currentLanguage === "ja" ? "en" : "ja";

        localStorage.setItem(
            "novexion-language",
            this.currentLanguage
        );

        await this.loadTranslations();
        this.updateButton();
        this.applyTranslations();
    },

    updateButton() {
        const button = document.getElementById("language-toggle");

        if (button) {
            button.textContent =
                this.currentLanguage === "ja" ? "EN" : "JA";
        }
    }
};

document.addEventListener("DOMContentLoaded", () => {
    LanguageManager.init();
});

document.addEventListener("click", event => {
    if (event.target.closest("#language-toggle")) {
        LanguageManager.toggle();
    }
});
