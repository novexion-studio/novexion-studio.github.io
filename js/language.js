
/**
 * NOVEXION - Language Manager
 * Version: 2.1
 *
 * Supports Japanese and English.
 * Saves language preference in localStorage.
 */

const LanguageManager = {

    currentLanguage: "ja",

    translations: {},

    async init() {

        const savedLanguage =
            localStorage.getItem("novexion-language");

        this.currentLanguage =
            savedLanguage === "en" ? "en" : "ja";

        await this.loadTranslations();

        this.applyTranslations();
        this.updateButton();

        document.dispatchEvent(
            new CustomEvent("languageReady", {
                detail: {
                    language: this.currentLanguage
                }
            })
        );

        document.addEventListener(
            "componentsLoaded",
            () => {
                this.applyTranslations();
                this.updateButton();
            }
        );
    },


    async loadTranslations() {

        try {

            const response = await fetch(
                `/locales/${this.currentLanguage}.json`
            );

            if (!response.ok) {
                throw new Error(
                    `Translation file error: ${response.status}`
                );
            }

            this.translations = await response.json();

        } catch (error) {

            console.error(
                "Translation loading error:",
                error
            );

        }
    },


    getTranslation(key) {

        return key.split(".").reduce(
            (object, part) => object?.[part],
            this.translations
        );

    },


    applyTranslations() {

        document.querySelectorAll("[data-i18n]").forEach(
            element => {

                const translation = this.getTranslation(
                    element.dataset.i18n
                );

                if (translation !== undefined) {
                    element.textContent = translation;
                }

            }
        );

        document.documentElement.lang =
            this.currentLanguage;

    },


    async toggle() {

        const nextLanguage =
            this.currentLanguage === "ja" ? "en" : "ja";

        const previousLanguage = this.currentLanguage;

        this.currentLanguage = nextLanguage;

        await this.loadTranslations();

        if (Object.keys(this.translations).length === 0) {
            this.currentLanguage = previousLanguage;
            return;
        }

        localStorage.setItem(
            "novexion-language",
            this.currentLanguage
        );

        this.applyTranslations();
        this.updateButton();

        // Notify other scripts that language has changed
        document.dispatchEvent(
            new CustomEvent("languageChanged", {
                detail: {
                    language: this.currentLanguage
                }
            })
        );

    },


    updateButton() {

        const button =
            document.getElementById("language-toggle");

        if (button) {

            button.textContent =
                this.currentLanguage === "ja"
                    ? "EN"
                    : "JA";

        }

    }

};


document.addEventListener(
    "DOMContentLoaded",
    () => {
        LanguageManager.init();
    }
);


document.addEventListener("click", event => {

    if (event.target.closest("#language-toggle")) {
        LanguageManager.toggle();
    }

});
