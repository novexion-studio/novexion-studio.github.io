
const LanguageManager = {
    currentLanguage: "ja",
    translations: {},

    async init() {
        const saved = localStorage.getItem("novexion-language");

        this.currentLanguage = saved === "en" ? "en" : "ja";

        await this.loadTranslations();
        this.applyTranslations();
        this.updateButton();

        document.addEventListener("componentsLoaded", () => {
            this.applyTranslations();
            this.updateButton();
        });
    },

    async loadTranslations() {
        try {
            const response = await fetch(
                `/locales/${this.currentLanguage}.json`
            );

            if (!response.ok) {
                throw new Error(`HTTP ${response.status}`);
            }

            this.translations = await response.json();

        } catch (error) {
            console.error("Translation loading error:", error);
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
            const translation = this.getTranslation(
                element.dataset.i18n
            );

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

        this.applyTranslations();
        this.updateButton();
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
