import { supabase } from "./supabase-client.js";

const authHeader = document.getElementById("header-auth");
const authLinks =
    document.getElementById("auth-header-links");
const profileMenu =
    document.getElementById("profile-menu");
const profileButton =
    document.getElementById("profile-menu-button");
const profileInitial =
    document.getElementById("profile-initial");
const profileDropdown =
    document.getElementById("profile-menu-dropdown");
const accountLink =
    document.getElementById("profile-account-link");
const logoutButton =
    document.getElementById("logout-button");

let authHeaderInitialized = false;
let activeUserId = null;
let authStateVersion = 0;
let logoutInProgress = false;

function clearRegistrationStateFlags() {
    try {
        sessionStorage.removeItem(
            "novexion-register-pending"
        );
        sessionStorage.removeItem(
            "novexion-register-confirmed"
        );
    } catch {
        // Authentication state is handled by Supabase.
    }
}

function getText(key) {
    if (
        typeof LanguageManager !== "undefined"
        && typeof LanguageManager.getTranslation === "function"
    ) {
        const translation =
            LanguageManager.getTranslation(key);

        if (translation !== undefined) {
            return translation;
        }
    }

    return key;
}

function updateAuthHeaderTranslations() {
    if (profileButton) {
        profileButton.setAttribute(
            "aria-label",
            getText("auth.profileMenu")
        );
    }

    if (accountLink) {
        accountLink.textContent =
            getText("auth.account");
    }

    if (logoutButton) {
        logoutButton.textContent =
            getText("auth.logout");
    }
}

function closeProfileMenu() {
    if (!profileMenu || !profileDropdown) {
        return;
    }

    profileDropdown.hidden = true;
    profileButton.setAttribute("aria-expanded", "false");
}

function openProfileMenu() {
    if (!profileMenu || !profileDropdown) {
        return;
    }

    profileDropdown.hidden = false;
    profileButton.setAttribute("aria-expanded", "true");

    const firstItem =
        profileDropdown.querySelector("[role='menuitem']");

    firstItem?.focus();
}

function toggleProfileMenu() {
    if (profileDropdown.hidden) {
        openProfileMenu();
    } else {
        closeProfileMenu();
    }
}

function hideAuthControls() {
    authLinks.hidden = true;
    profileMenu.hidden = true;
    closeProfileMenu();
}

function showLoggedOut(clearRegistrationFlags = true) {
    if (clearRegistrationFlags) {
        clearRegistrationStateFlags();
    }

    activeUserId = null;
    profileInitial.textContent = "";
    hideAuthControls();
    authLinks.hidden = false;
}

function getInitial(user, username) {
    const source =
        username?.trim()
        || user?.email?.trim()
        || "";

    return source
        ? source.charAt(0).toUpperCase()
        : "?";
}

async function fetchUsername(userId) {
    try {
        const { data, error } =
            await supabase
                .from("profiles")
                .select("username")
                .eq("id", userId)
                .maybeSingle();

        if (error) {
            return null;
        }

        return data?.username ?? null;
    } catch {
        return null;
    }
}

async function showLoggedIn(session, version) {
    const user = session?.user;

    if (!user) {
        showLoggedOut();
        return;
    }

    activeUserId = user.id;
    hideAuthControls();

    const username =
        await fetchUsername(user.id);

    if (
        version !== authStateVersion
        || activeUserId !== user.id
    ) {
        return;
    }

    profileInitial.textContent =
        getInitial(user, username);

    authLinks.hidden = true;
    profileMenu.hidden = false;
}

async function handleSession(session) {
    authStateVersion += 1;
    const version = authStateVersion;

    if (
        !session?.user
        || !session.user.email_confirmed_at
    ) {
        showLoggedOut();
        return;
    }

    await showLoggedIn(session, version);
}

async function checkInitialSession() {
    try {
        const { data, error } =
            await supabase.auth.getSession();

        if (error) {
            showLoggedOut(false);
            return;
        }

        await handleSession(data?.session);
    } catch {
        showLoggedOut(false);
    }
}

async function handleLogout() {
    if (logoutInProgress) {
        return;
    }

    logoutInProgress = true;
    logoutButton.disabled = true;

    try {
        const { error } =
            await supabase.auth.signOut();

        if (error) {
            logoutInProgress = false;
            logoutButton.disabled = false;
            return;
        }

        clearRegistrationStateFlags();
        window.location.assign("/");
    } catch {
        logoutInProgress = false;
        logoutButton.disabled = false;
    }
}

function bindEvents() {
    profileButton.addEventListener("click", event => {
        event.stopPropagation();
        toggleProfileMenu();
    });

    document.addEventListener("click", event => {
        if (
            profileMenu.hidden
            || profileMenu.contains(event.target)
        ) {
            return;
        }

        closeProfileMenu();
    });

    document.addEventListener("keydown", event => {
        if (
            event.key === "Escape"
            && !profileDropdown.hidden
        ) {
            closeProfileMenu();
            profileButton.focus();
        }
    });

    logoutButton.addEventListener(
        "click",
        handleLogout
    );

    document.addEventListener("languageReady", () => {
        updateAuthHeaderTranslations();
    });

    document.addEventListener("languageChanged", () => {
        updateAuthHeaderTranslations();
    });
}

export function initAuthHeader() {
    if (
        authHeaderInitialized
        || !authHeader
        || !authLinks
        || !profileMenu
        || !profileButton
        || !profileDropdown
        || !logoutButton
    ) {
        return;
    }

    authHeaderInitialized = true;
    updateAuthHeaderTranslations();
    bindEvents();

    supabase.auth.onAuthStateChange(
        (event, session) => {
            if (
                event === "SIGNED_IN"
                || event === "INITIAL_SESSION"
                || event === "USER_UPDATED"
            ) {
                handleSession(session);
            }

            if (event === "SIGNED_OUT") {
                authStateVersion += 1;
                clearRegistrationStateFlags();
                showLoggedOut();
            }
        }
    );

    checkInitialSession();
}
