import { supabase } from "./supabase-client.js";

const LOGIN_URL = "/login/";

const loadingElement =
    document.getElementById("account-loading");
const contentElement =
    document.getElementById("account-content");
const errorElement =
    document.getElementById("account-error");
const errorMessageElement =
    document.getElementById("account-error-message");
const emailElement =
    document.getElementById("account-email");
const usernameElement =
    document.getElementById("account-username");
const createdAtElement =
    document.getElementById("account-created-at");
const profileStatusElement =
    document.getElementById("account-profile-status");
const logoutButton =
    document.getElementById("account-logout");
const logoutErrorElement =
    document.getElementById("account-logout-error");

let activeUserId = null;
let authStateVersion = 0;
let logoutInProgress = false;
let currentErrorKey = null;
let currentLogoutErrorKey = null;
let currentProfileStatusKey = null;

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

function showLoading() {
    loadingElement.hidden = false;
    contentElement.hidden = true;
    errorElement.hidden = true;
}

function showError(key) {
    currentErrorKey = key;
    errorMessageElement.textContent = getText(key);
    loadingElement.hidden = true;
    contentElement.hidden = true;
    errorElement.hidden = false;
}

function showLogoutError(key) {
    currentLogoutErrorKey = key;
    logoutErrorElement.textContent = getText(key);
    logoutErrorElement.hidden = false;
}

function clearLogoutError() {
    currentLogoutErrorKey = null;
    logoutErrorElement.textContent = "";
    logoutErrorElement.hidden = true;
}

function showProfileStatus(key) {
    currentProfileStatusKey = key;
    profileStatusElement.textContent = getText(key);
    profileStatusElement.hidden = false;
}

function clearProfileStatus() {
    currentProfileStatusKey = null;
    profileStatusElement.textContent = "";
    profileStatusElement.hidden = true;
}

function formatCreatedAt(createdAt) {
    if (!createdAt) {
        return getText("account.unavailable");
    }

    const date = new Date(createdAt);

    if (Number.isNaN(date.getTime())) {
        return getText("account.unavailable");
    }

    const language =
        typeof LanguageManager !== "undefined"
        && LanguageManager.currentLanguage === "en"
            ? "en-US"
            : "ja-JP";

    return new Intl.DateTimeFormat(
        language,
        {
            dateStyle: "long"
        }
    ).format(date);
}

async function fetchProfile(userId) {
    try {
        const { data, error } =
            await supabase
                .from("profiles")
                .select("username")
                .eq("id", userId)
                .maybeSingle();

        if (error) {
            return {
                username: null,
                failed: true
            };
        }

        return {
            username: data?.username ?? null,
            failed: false
        };
    } catch {
        return {
            username: null,
            failed: true
        };
    }
}

async function renderAccount(session, version) {
    const user = session?.user;

    if (!user) {
        window.location.assign(LOGIN_URL);
        return;
    }

    activeUserId = user.id;
    clearLogoutError();
    clearProfileStatus();

    const profile =
        await fetchProfile(user.id);

    if (
        version !== authStateVersion
        || activeUserId !== user.id
    ) {
        return;
    }

    emailElement.textContent =
        user.email ?? getText("account.unavailable");

    usernameElement.textContent =
        profile.username?.trim()
        || getText("account.unavailable");

    createdAtElement.textContent =
        formatCreatedAt(user.created_at);

    if (profile.failed) {
        showProfileStatus(
            "account.profileUnavailable"
        );
    }

    loadingElement.hidden = true;
    errorElement.hidden = true;
    contentElement.hidden = false;
}

async function handleSession(session) {
    authStateVersion += 1;
    const version = authStateVersion;

    if (
        !session?.user
        || !session.user.email_confirmed_at
    ) {
        window.location.assign(LOGIN_URL);
        return;
    }

    await renderAccount(session, version);
}

async function checkInitialSession() {
    try {
        const { data, error } =
            await supabase.auth.getSession();

        if (error) {
            showError("account.errors.sessionCheck");
            return;
        }

        if (!data?.session) {
            window.location.assign(LOGIN_URL);
            return;
        }

        await handleSession(data.session);
    } catch {
        showError("account.errors.sessionCheck");
    }
}

async function handleLogout() {
    if (logoutInProgress) {
        return;
    }

    logoutInProgress = true;
    logoutButton.disabled = true;
    logoutButton.setAttribute("aria-busy", "true");
    clearLogoutError();

    try {
        const { error } =
            await supabase.auth.signOut();

        if (error) {
            showLogoutError(
                "account.errors.logout"
            );
            logoutInProgress = false;
            logoutButton.disabled = false;
            logoutButton.setAttribute(
                "aria-busy",
                "false"
            );
            return;
        }

        window.location.assign("/");
    } catch {
        showLogoutError(
            "account.errors.logout"
        );
        logoutInProgress = false;
        logoutButton.disabled = false;
        logoutButton.setAttribute(
            "aria-busy",
            "false"
        );
    }
}

function updateDynamicTranslations() {
    if (currentErrorKey) {
        errorMessageElement.textContent =
            getText(currentErrorKey);
    }

    if (currentLogoutErrorKey) {
        logoutErrorElement.textContent =
            getText(currentLogoutErrorKey);
    }

    if (currentProfileStatusKey) {
        profileStatusElement.textContent =
            getText(currentProfileStatusKey);
    }
}

logoutButton.addEventListener("click", handleLogout);

document.addEventListener("DOMContentLoaded", () => {
    showLoading();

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
                window.location.assign(LOGIN_URL);
            }
        }
    );

    checkInitialSession();
});

document.addEventListener("languageReady", () => {
    updateDynamicTranslations();
});

document.addEventListener("languageChanged", () => {
    updateDynamicTranslations();
});
