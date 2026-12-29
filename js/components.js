
/**
 * NOVEXION - Common Components Loader
 * Loads shared header and footer HTML.
 */

async function loadComponent(elementId, filePath) {
    const element = document.getElementById(elementId);

    if (!element) {
        console.warn(`Component target not found: #${elementId}`);
        return;
    }

    try {
        const response = await fetch(filePath);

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

async function loadCommonComponents() {
    await Promise.all([
        loadComponent("site-header", "/components/header.html"),
        loadComponent("site-footer", "/components/footer.html")
    ]);

    document.dispatchEvent(
        new Event("componentsLoaded")
    );
}

document.addEventListener("DOMContentLoaded", () => {
    loadCommonComponents();
});
