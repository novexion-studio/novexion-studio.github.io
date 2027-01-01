import { supabase } from "./supabase-client.js";

const ACCOUNT_URL = "/account/";

const form = document.getElementById("login-form");
const submitButton = document.getElementById("login-submit");
const statusElement = document.getElementById("login-status");
const errorElement = document.getElementById("login-error");
const passwordResetLink =
    document.getElementById("password-reset-link");

const fields = {
    email: document.getElementById("login-email"),
    password: document.getElementById("login-password")
};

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

function clearFieldErrors() {
    for (const field of Object.values(fields)) {
        field.removeAttribute("aria-invalid");
    }
}

function showError(key, field = null) {
    clearFieldErrors();

    currentErrorKey = key;
    errorElement.textContent = getText(key);
    errorElement.hidden = false;

    if (field) {
        field.setAttribute("aria-invalid", "true");
    }
}

function clearError() {
    currentErrorKey = null;
    clearFieldErrors();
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
        setStatus("login.processing");
    } else {
        clearStatus();
    }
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

function validateForm() {
    clearError();

    const email = fields.email.value.trim();
    const password = fields.password.value;

    if (!email || !fields.email.validity.valid) {
        showError("login.errors.email", fields.email);
        fields.email.focus();
        return null;
    }

    if (password.length < 8) {
        showError(
            "login.errors.passwordLength",
            fields.password
        );
        fields.password.focus();
        return null;
    }

    return {
        email,
        password
    };
}

function getAuthErrorKey(error) {
    const message = String(error?.message ?? "").toLowerCase();
    const code = String(error?.code ?? "").toLowerCase();
    const status = Number(error?.status);

    if (
        code === "email_not_confirmed"
        || message.includes("email not confirmed")
        || message.includes("email is not confirmed")
    ) {
        return "login.errors.emailNotConfirmed";
    }

    if (
        code === "invalid_credentials"
        || code === "invalid_login_credentials"
        || message.includes("invalid login credentials")
        || message.includes("invalid credentials")
    ) {
        return "login.errors.invalidCredentials";
    }

    if (
        code === "over_email_send_rate_limit"
        || message.includes("rate limit")
        || message.includes("too many")
        || status === 429
    ) {
        return "login.errors.rateLimited";
    }

    if (
        message.includes("network")
        || message.includes("fetch")
    ) {
        return "login.errors.network";
    }

    return "login.errors.unexpected";
}

async function checkExistingSession() {
    try {
        const { data, error } =
            await supabase.auth.getSession();

        if (error) {
            showError("login.errors.sessionCheck");
            return;
        }

        const session = data?.session;

        if (
            session?.user
            && session.user.email_confirmed_at
        ) {
            window.location.assign(ACCOUNT_URL);
        }
    } catch {
        showError("login.errors.sessionCheck");
    }
}

async function handleSubmit(event) {
    event.preventDefault();

    if (submitting) {
        return;
    }

    const values = validateForm();

    if (!values) {
        return;
    }

    setSubmitting(true);

    try {
        const { data, error } =
            await supabase.auth.signInWithPassword({
                email: values.email,
                password: values.password
            });

        if (error) {
            showError(getAuthErrorKey(error));
            setSubmitting(false);
            return;
        }

        const session = data?.session;

        if (
            !session?.user
            || !session.user.email_confirmed_at
        ) {
            showError("login.errors.emailNotConfirmed");
            setSubmitting(false);
            return;
        }

        window.location.assign(ACCOUNT_URL);
    } catch {
        showError("login.errors.network");
        setSubmitting(false);
    }
}

passwordResetLink.addEventListener("click", event => {
    event.preventDefault();
    showError("login.errors.passwordResetUnavailable");
});

form.addEventListener("submit", handleSubmit);

document.addEventListener("DOMContentLoaded", () => {
    checkExistingSession();
});

document.addEventListener("languageReady", () => {
    updateDynamicTranslations();
});

document.addEventListener("languageChanged", () => {
    updateDynamicTranslations();
});
