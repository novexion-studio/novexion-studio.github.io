import { supabase } from "./supabase-client.js";

const LOGIN_URL = "/login/";
const ACCOUNT_URL = "/account/";
const EMAIL_REDIRECT_URL =
    "https://novexion-studio.github.io/account/email/";

const mainElement = document.querySelector(
    "[data-account-mode]"
);
const form = document.getElementById("account-edit-form");
const submitButton =
    document.getElementById("account-edit-submit");
const statusElement =
    document.getElementById("account-edit-status");
const errorElement =
    document.getElementById("account-edit-error");
const currentValueElement =
    document.getElementById("account-current-value");
const valueElement =
    document.getElementById("account-edit-value");
const confirmElement =
    document.getElementById("account-edit-confirm");
const currentPasswordElement =
    document.getElementById("account-edit-current");

const mode = mainElement?.dataset.accountMode;

let sessionUser = null;
let submitting = false;
let currentStatusKey = null;
let currentErrorKey = null;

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

function setStatus(key) {
    currentStatusKey = key;
    statusElement.textContent = getText(key);
    statusElement.hidden = false;
}

function clearStatus() {
    currentStatusKey = null;
    statusElement.textContent = "";
    statusElement.hidden = true;
}

function showError(key) {
    currentErrorKey = key;
    errorElement.textContent = getText(key);
    errorElement.hidden = false;
}

function clearError() {
    currentErrorKey = null;
    errorElement.textContent = "";
    errorElement.hidden = true;
}

function setSubmitting(isSubmitting) {
    submitting = isSubmitting;
    submitButton.disabled = isSubmitting;
    submitButton.setAttribute(
        "aria-busy",
        String(isSubmitting)
    );

    if (isSubmitting) {
        setStatus("accountEdit.processing");
    } else {
        clearStatus();
    }
}

function setFormDisabled(isDisabled) {
    for (const element of form.elements) {
        element.disabled = isDisabled;
    }

    submitButton.disabled = isDisabled;
}

function updateDynamicTranslations() {
    if (currentStatusKey) {
        statusElement.textContent =
            getText(currentStatusKey);
    }

    if (currentErrorKey) {
        errorElement.textContent =
            getText(currentErrorKey);
    }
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

async function loadCurrentInfo() {
    if (mode === "username") {
        const username =
            await fetchUsername(sessionUser.id);

        currentValueElement.textContent =
            username
            || getText("account.unavailable");
    }

    if (mode === "email") {
        currentValueElement.textContent =
            sessionUser.email
            || getText("account.unavailable");
    }
}

function validateUsername() {
    const username = valueElement.value.trim();

    if (username.length < 1 || username.length > 32) {
        showError("accountEdit.errors.usernameLength");
        valueElement.focus();
        return null;
    }

    return username;
}

function validateEmail() {
    const email = valueElement.value.trim();
    const confirmEmail =
        confirmElement.value.trim();

    if (!email || !valueElement.validity.valid) {
        showError("accountEdit.errors.email");
        valueElement.focus();
        return null;
    }

    if (
        !confirmEmail
        || confirmEmail !== email
    ) {
        showError("accountEdit.errors.emailMismatch");
        confirmElement.focus();
        return null;
    }

    return email;
}

function validatePassword() {
    const currentPassword =
        currentPasswordElement.value;
    const password = valueElement.value;
    const confirmPassword =
        confirmElement.value;

    if (!currentPassword) {
        showError("accountEdit.errors.currentPassword");
        currentPasswordElement.focus();
        return null;
    }

    if (password.length < 8) {
        showError("accountEdit.errors.passwordLength");
        valueElement.focus();
        return null;
    }

    if (password !== confirmPassword) {
        showError("accountEdit.errors.passwordMismatch");
        confirmElement.focus();
        return null;
    }

    return {
        currentPassword,
        password
    };
}

function getUpdateErrorKey(error) {
    const message =
        String(error?.message ?? "").toLowerCase();
    const code =
        String(error?.code ?? "").toLowerCase();
    const status = Number(error?.status);

    if (
        mode === "username"
        && (
            code === "23505"
            || message.includes("duplicate")
            || message.includes("already")
        )
    ) {
        return "accountEdit.errors.usernameDuplicate";
    }

    if (
        message.includes("rate limit")
        || message.includes("too many")
        || status === 429
    ) {
        return "accountEdit.errors.rateLimited";
    }

    if (
        message.includes("network")
        || message.includes("fetch")
    ) {
        return "accountEdit.errors.network";
    }

    return "accountEdit.errors.unexpected";
}

async function updateUsername() {
    const username = validateUsername();

    if (!username) {
        return;
    }

    setSubmitting(true);
    clearError();

    try {
        const { error } =
            await supabase
                .from("profiles")
                .update({ username })
                .eq("id", sessionUser.id);

        if (error) {
            showError(getUpdateErrorKey(error));
            setSubmitting(false);
            return;
        }

        setSubmitting(false);
        currentValueElement.textContent = username;
        setStatus("accountEdit.successUsername");
    } catch {
        showError("accountEdit.errors.network");
        setSubmitting(false);
    }
}

async function updateEmail() {
    const email = validateEmail();

    if (!email) {
        return;
    }

    setSubmitting(true);
    clearError();

    try {
        const { error } =
            await supabase.auth.updateUser({
                email,
                options: {
                    emailRedirectTo: EMAIL_REDIRECT_URL
                }
            });

        if (error) {
            showError(getUpdateErrorKey(error));
            setSubmitting(false);
            return;
        }

        setSubmitting(false);
        setStatus("accountEdit.successEmail");
    } catch {
        showError("accountEdit.errors.network");
        setSubmitting(false);
    }
}

async function updatePassword() {
    const values = validatePassword();

    if (!values) {
        return;
    }

    setSubmitting(true);
    clearError();

    try {
        const { error: reauthError } =
            await supabase.auth.signInWithPassword({
                email: sessionUser.email,
                password: values.currentPassword
            });

        if (reauthError) {
            showError(
                "accountEdit.errors.currentPasswordIncorrect"
            );
            setSubmitting(false);
            return;
        }

        const { error } =
            await supabase.auth.updateUser({
                password: values.password
            });

        if (error) {
            showError(getUpdateErrorKey(error));
            setSubmitting(false);
            return;
        }

        setSubmitting(false);
        setStatus("accountEdit.successPassword");
        currentPasswordElement.value = "";
        valueElement.value = "";
        confirmElement.value = "";
    } catch {
        showError("accountEdit.errors.network");
        setSubmitting(false);
    }
}

async function handleSubmit(event) {
    event.preventDefault();

    if (submitting) {
        return;
    }

    clearError();
    clearStatus();

    if (mode === "username") {
        await updateUsername();
        return;
    }

    if (mode === "email") {
        await updateEmail();
        return;
    }

    if (mode === "password") {
        await updatePassword();
    }
}

async function checkSession() {
    try {
        const { data, error } =
            await supabase.auth.getSession();

        if (error) {
            showError("accountEdit.errors.sessionCheck");
            setFormDisabled(true);
            return;
        }

        if (
            !data?.session?.user
            || !data.session.user.email_confirmed_at
        ) {
            window.location.assign(LOGIN_URL);
            return;
        }

        sessionUser = data.session.user;
        setFormDisabled(false);
        await loadCurrentInfo();
    } catch {
        showError("accountEdit.errors.sessionCheck");
        setFormDisabled(true);
    }
}

form.addEventListener("submit", handleSubmit);

document.addEventListener("DOMContentLoaded", () => {
    setFormDisabled(true);

    supabase.auth.onAuthStateChange(
        (event, session) => {
            if (event === "SIGNED_OUT") {
                window.location.assign(LOGIN_URL);
                return;
            }

            if (
                (
                    event === "SIGNED_IN"
                    || event === "INITIAL_SESSION"
                    || event === "USER_UPDATED"
                )
                && session?.user
            ) {
                sessionUser = session.user;
            }
        }
    );

    checkSession();
});

document.addEventListener("languageReady", () => {
    updateDynamicTranslations();
});

document.addEventListener("languageChanged", () => {
    updateDynamicTranslations();
});
