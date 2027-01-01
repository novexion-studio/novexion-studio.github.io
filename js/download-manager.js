
/**
 * NOVEXION - Download Manager
 * Version: 2.1
 *
 * Common download management system.
 * Supports multiple games and Japanese / English.
 *
 * JSON source:
 * /data/games/{game-id}/versions.json
 */

const DownloadManager = {

    instances: [],

    translations: {
        ja: {
            development: "開発中",
            released: "ダウンロード",
            unavailable: "配信停止中",
            releaseDate: "リリース日",
            dateTBD: "未定",
            notes: "更新内容",
            loadError: "バージョン情報を読み込めませんでした。",
            noVersions: "過去のバージョンは現在利用できません。"
        },

        en: {
            development: "In Development",
            released: "Download",
            unavailable: "Distribution Stopped",
            releaseDate: "Release Date",
            dateTBD: "TBD",
            notes: "Update Notes",
            loadError: "Failed to load version information.",
            noVersions: "Previous versions are currently unavailable."
        }
    },


    // =========================================
    // Language
    // =========================================

    getLanguage() {
        return window.LanguageManager?.currentLanguage === "en"
            ? "en"
            : "ja";
    },


    getText(key) {
        const language = this.getLanguage();

        return (
            this.translations[language]?.[key] ??
            this.translations.ja[key] ??
            key
        );
    },


    // =========================================
    // Game Information
    // =========================================

    getGameName(data) {
        const language = this.getLanguage();

        if (typeof data.gameName === "string") {
            return data.gameName;
        }

        return (
            data.gameName?.[language] ||
            data.gameName?.ja ||
            data.gameId ||
            "NOVEXION GAME"
        );
    },


    // =========================================
    // Date
    // =========================================

    formatDate(dateString) {
        if (!dateString) {
            return this.getText("dateTBD");
        }

        if (!/^\d{4}-\d{2}-\d{2}$/.test(dateString)) {
            return this.getText("dateTBD");
        }

        const [year, month, day] =
            dateString.split("-").map(Number);

        const date = new Date(
            Date.UTC(year, month - 1, day, 12)
        );

        if (
            date.getUTCFullYear() !== year ||
            date.getUTCMonth() !== month - 1 ||
            date.getUTCDate() !== day
        ) {
            return this.getText("dateTBD");
        }

        return new Intl.DateTimeFormat(
            this.getLanguage() === "ja"
                ? "ja-JP"
                : "en-US",
            {
                timeZone: "Asia/Tokyo",
                year: "numeric",
                month: "long",
                day: "numeric"
            }
        ).format(date);
    },


    // =========================================
    // Version Status
    // =========================================

    getStatus(version) {
        if (version.released !== true) {
            return "development";
        }

        else if (version.available !== true) {
            return "unavailable";
        }

        return "released";
    },


    isDownloadAvailable(version) {
        if (
            this.getStatus(version) !== "released" ||
            typeof version.downloadUrl !== "string" ||
            version.downloadUrl.trim() === ""
        ) {
            return false;
        }

        try {
            const url = new URL(version.downloadUrl);

            return url.protocol === "https:";
        } catch {
            return false;
        }
    },


    // =========================================
    // Initialization
    // =========================================

    async init() {
        const roots = document.querySelectorAll(
            "[data-version-source]"
        );

        for (const root of roots) {
            const instance = {
                root,
                data: null
            };

            this.instances.push(instance);

            await this.loadVersions(instance);
        }

        this.renderAll();

        document.addEventListener(
            "languageChanged",
            () => {
                this.renderAll();
            }
        );
    },


    // =========================================
    // Load JSON
    // =========================================

    async loadVersions(instance) {
        try {
            const source =
                instance.root.dataset.versionSource;

            if (!source) {
                throw new Error("Version source is missing.");
            }

            const response = await fetch(source, {
                cache: "no-cache"
            });

            if (!response.ok) {
                throw new Error(`HTTP ${response.status}`);
            }

            const data = await response.json();

            if (
                !data ||
                !Array.isArray(data.versions) ||
                typeof data.gameId !== "string"
            ) {
                throw new Error(
                    "Invalid versions.json structure."
                );
            }

            instance.data = data;

        } catch (error) {
            console.error(
                "Download Manager Error:",
                error
            );

            instance.data = {
                error: true,
                versions: []
            };
        }
    },


    // =========================================
    // Rendering
    // =========================================

    renderAll() {
        for (const instance of this.instances) {
            this.renderInstance(instance);
        }
    },


    renderInstance(instance) {
        const root = instance.root;
        const data = instance.data;

        if (!data) return;

        if (data.error) {
            this.showError(root);
            return;
        }

        const latest = data.versions[0];

        if (!latest) {
            this.showError(root);
            return;
        }

        const gameName = this.getGameName(data);

        this.renderLatest(root, latest, gameName);

        this.renderMainDownload(
            root,
            latest,
            gameName
        );

        this.renderHistory(
            root,
            data.versions,
            gameName
        );

        // Show areas only after successful rendering.
        const latestArea = root.querySelector(
            "[data-version-latest]"
        );

        const mainArea = root.querySelector(
            "[data-version-main]"
        );

        if (latestArea) {
            latestArea.hidden = false;
        }

        if (mainArea) {
            mainArea.hidden = false;
        }
    },


    // =========================================
    // Latest Version
    // =========================================

    renderLatest(root, version, gameName) {
        const name = root.querySelector(
            "[data-version-latest-name]"
        );

        const date = root.querySelector(
            "[data-version-latest-date]"
        );

        const button = root.querySelector(
            "[data-version-latest-button]"
        );

        const label = root.querySelector(
            "[data-version-latest-label]"
        );

        if (name) {
            name.textContent =
                `${gameName} ${version.version}`;
        }

        if (date) {
            date.textContent =
                `${this.getText("releaseDate")}: ` +
                this.formatDate(version.releaseDate);
        }

        this.configureButton(
            button,
            label,
            version
        );
    },


    // =========================================
    // Main Download
    // =========================================

    renderMainDownload(root, version, gameName) {
        const name = root.querySelector(
            "[data-version-main-name]"
        );

        const button = root.querySelector(
            "[data-version-main-button]"
        );

        const label = root.querySelector(
            "[data-version-main-label]"
        );

        if (name) {
            name.textContent =
                `${gameName} ${version.version}`;
        }

        this.configureButton(
            button,
            label,
            version
        );
    },


    // =========================================
    // Download Button
    // =========================================

    configureButton(button, label, version) {
        if (!button || !label) return;

        const status = this.getStatus(version);

        const available =
            this.isDownloadAvailable(version);

        button.disabled = !available;
        button.onclick = null;

        if (status === "development") {
            label.textContent =
                this.getText("development");

            return;
        }

        else if (status === "unavailable") {
            label.textContent =
                this.getText("unavailable");

            return;
        }

        label.textContent =
            this.getText("released");

        if (available) {
            button.onclick = () => {
                window.location.assign(
                    version.downloadUrl
                );
            };
        }
    },


    // =========================================
    // Previous Versions
    // =========================================

    renderHistory(root, versions, gameName) {
        const container = root.querySelector(
            "[data-version-history]"
        );

        const empty = root.querySelector(
            "[data-version-empty]"
        );

        if (!container) return;

        container.replaceChildren();

        // First entry is always the latest version.
        // Previous versions must have been released.
        const previousVersions = versions
            .slice(1)
            .filter(
                version => version.released === true
            );

        if (empty) {
            empty.hidden =
                previousVersions.length > 0;
        }

        for (const version of previousVersions) {
            container.appendChild(
                this.createVersionCard(
                    version,
                    gameName
                )
            );
        }
    },


    // =========================================
    // Version Card
    // =========================================

    createVersionCard(version, gameName) {
        const card = document.createElement("div");
        card.className = "project-card";

        const title = document.createElement("h3");

        title.textContent =
            `${gameName} ${version.version}`;

        const date = document.createElement("p");

        date.textContent =
            `${this.getText("releaseDate")}: ` +
            this.formatDate(version.releaseDate);

        const notesTitle = document.createElement("h4");

        notesTitle.textContent =
            this.getText("notes");

        const notes = document.createElement("ul");

        const language = this.getLanguage();

        const selectedNotes =
            version.notes?.[language] ??
            version.notes?.ja ??
            [];

        if (Array.isArray(selectedNotes)) {
            for (const note of selectedNotes) {
                const item = document.createElement("li");

                item.textContent = String(note);

                notes.appendChild(item);
            }
        }

        const button = document.createElement("button");

        button.className = "download-button";
        button.type = "button";

        const label = document.createElement("span");

        button.appendChild(label);

        this.configureButton(
            button,
            label,
            version
        );

        card.append(
            title,
            date,
            notesTitle,
            notes,
            button
        );

        return card;
    },


    // =========================================
    // Error Handling
    // =========================================

    showError(root) {
        const latestArea = root.querySelector(
            "[data-version-latest]"
        );

        const mainArea = root.querySelector(
            "[data-version-main]"
        );

        if (latestArea) {
            latestArea.hidden = true;
        }

        if (mainArea) {
            mainArea.hidden = true;
        }

        const container = root.querySelector(
            "[data-version-history]"
        );

        if (container) {
            container.replaceChildren();
        }

        const empty = root.querySelector(
            "[data-version-empty]"
        );

        if (empty) {
            empty.textContent =
                this.getText("loadError");

            empty.hidden = false;
        }
    }

};


// =========================================
// Start
// =========================================

document.addEventListener(
    "DOMContentLoaded",
    () => {
        DownloadManager.init();
    }
);
