
/**
 * NOVEXION - Common Components Loader
 * Version: 2.0
 *
 * Loads shared header and footer HTML.
 * Updates the copyright year automatically.
 */

async function loadComponent(elementId, filePath) {
    const element = document.getElementById(elementId);

    if (!element) {
        console.warn(`Component target not found: #${elementId}`);
        return;
    }

    try {
        const response = await fetch(filePath, {
    cache: "no-store"
});

        if (!response.ok) {
            throw new Error(
                `Failed to load ${filePath}: ${response.status}`
            );
        }

        element.innerHTML = await response.text();

    } catch (error) {
        console.error(error);
        element.innerHTML = "";
    }
}


function updateCopyrightYear() {
    const yearElement = document.getElementById("copyright-year");

    if (yearElement) {
        yearElement.textContent = new Date().getFullYear();
    }
}


async function loadCommonComponents() {

    await Promise.all([
        loadComponent("site-header", "/components/header.html"),
        loadComponent("site-footer", "/components/footer.html")
    ]);

    updateCopyrightYear();

    document.dispatchEvent(
        new Event("componentsLoaded")
    );

    try {
        const authHeader =
            await import("/js/auth-header.js");

        authHeader.initAuthHeader();
    } catch (error) {
        console.error(
            "Authentication header initialization error:",
            error
        );
    }
}


document.addEventListener("DOMContentLoaded", () => {
    loadCommonComponents();
});
