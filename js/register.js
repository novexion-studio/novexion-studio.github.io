import { supabase } from "./supabase-client.js";

const EMAIL_REDIRECT_URL =
    "https://novexion-studio.github.io/register/";
const PENDING_REGISTRATION_KEY =
    "novexion-register-pending";
const CONFIRMED_REGISTRATION_KEY =
    "novexion-register-confirmed";
const AUTH_CHECK_TIMEOUT_MS = 5000;

const form = document.getElementById("register-form");
const submitButton = document.getElementById("register-submit");
const statusElement = document.getElementById("register-status");
const errorElement = document.getElementById("register-error");
const resultElement = document.getElementById("register-result");
const resultTitleElement =
    document.getElementById("register-result-title");
const resultMessageElement =
    document.getElementById("register-result-message");
const loginLinkElement =
    document.getElementById("register-login-link");
const resendElement =
    document.getElementById("register-resend");
const resendEmailElement =
    document.getElementById("register-resend-email");
const resendButton =
    document.getElementById("register-resend-button");
const resendStatusElement =
    document.getElementById("register-resend-status");

const fields = {
    username: document.getElementById("register-username"),
    email: document.getElementById("register-email"),
    password: document.getElementById("register-password"),
    passwordConfirm:
        document.getElementById("register-password-confirm")
};

let submitting = false;
let registrationConfirmed = false;
let authStateSubscription = null;
let callbackInfo = null;
let callbackError = null;
let callbackAuthResolved = false;
let authCheckTimer = null;
let resending = false;
let currentStatusKey = null;
let currentErrorKey = null;
let currentErrorField = null;
let currentResultTitleKey = null;
let currentResultMessageKey = null;
let currentResendStatusKey = null;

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

    currentErrorField = null;
}

function showError(key, field = null) {
    clearFieldErrors();

    currentErrorKey = key;
    currentErrorField = field;
    errorElement.textContent = getText(key);
    errorElement.hidden = false;

    if (field) {
        field.setAttribute("aria-invalid", "true");
    }
}

function clearError() {
    currentErrorKey = null;
    currentErrorField = null;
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
        setStatus("register.processing");
    } else {
        clearStatus();
    }
}

function setFormDisabled(isDisabled) {
    for (const field of Object.values(fields)) {
        field.disabled = isDisabled;
    }

    submitButton.disabled = isDisabled;
}

function showResult(
    titleKey,
    messageKey,
    showLoginLink = false,
    showResend = false
) {
    currentResultTitleKey = titleKey;
    currentResultMessageKey = messageKey;

    resultTitleElement.textContent = getText(titleKey);
    resultMessageElement.textContent = getText(messageKey);
    loginLinkElement.hidden = !showLoginLink;
    resendElement.hidden = !showResend;
    resultElement.hidden = false;
    resultElement.tabIndex = -1;
    resultElement.focus();
    form.hidden = true;
    clearStatus();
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

    if (
        currentResultTitleKey
        && currentResultMessageKey
    ) {
        resultTitleElement.textContent =
            getText(currentResultTitleKey);
        resultMessageElement.textContent =
            getText(currentResultMessageKey);
    }

    if (currentResendStatusKey) {
        resendStatusElement.textContent =
            getText(currentResendStatusKey);
    }
}

function validateForm() {
    clearError();

    const username = fields.username.value.trim();
    const email = fields.email.value.trim();
    const password = fields.password.value;
    const passwordConfirm = fields.passwordConfirm.value;

    if (username.length < 1 || username.length > 32) {
        showError(
            "register.errors.usernameLength",
            fields.username
        );
        fields.username.focus();
        return null;
    }

    if (!email || !fields.email.validity.valid) {
        showError(
            "register.errors.email",
            fields.email
        );
        fields.email.focus();
        return null;
    }

    if (password.length < 8) {
        showError(
            "register.errors.passwordLength",
            fields.password
        );
        fields.password.focus();
        return null;
    }

    if (password !== passwordConfirm) {
        showError(
            "register.errors.passwordMismatch",
            fields.passwordConfirm
        );
        fields.passwordConfirm.focus();
        return null;
    }

    return {
        username,
        email,
        password
    };
}

function getAuthErrorKey(error) {
    const message = String(error?.message ?? "").toLowerCase();
    const code = String(error?.code ?? "").toLowerCase();
    const constraint = String(
        error?.constraint
        ?? error?.constraint_name
        ?? ""
    ).toLowerCase();
    const details = String(
        error?.details
        ?? error?.hint
        ?? ""
    ).toLowerCase();
    const status = Number(error?.status);

    if (
        code === "23505"
        && (
            constraint.includes("username")
            || details.includes("username")
            || message.includes("username")
        )
    ) {
        return "register.errors.usernameDuplicate";
    }

    if (
        message.includes("rate limit")
        || message.includes("too many")
        || code === "over_email_send_rate_limit"
        || status === 429
    ) {
        return "register.errors.rateLimited";
    }

    if (
        message.includes("network")
        || message.includes("fetch")
    ) {
        return "register.errors.network";
    }

    return "register.errors.unexpected";
}

function isEmailDuplicateError(error) {
    const message = String(error?.message ?? "").toLowerCase();
    const code = String(error?.code ?? "").toLowerCase();

    return (
        code === "user_already_exists"
        || code === "email_exists"
        || message.includes("already registered")
        || message.includes("email address has already")
    );
}

function setResendEmail(email) {
    resendEmailElement.value = email;
}

function setResendStatus(key) {
    currentResendStatusKey = key;
    resendStatusElement.textContent = getText(key);
    resendStatusElement.hidden = false;
}

function clearResendStatus() {
    currentResendStatusKey = null;
    resendStatusElement.textContent = "";
    resendStatusElement.hidden = true;
}

function showAmbiguousRegistration(email) {
    clearPendingRegistration();
    setResendEmail(email);
    setFormDisabled(true);
    showResult(
        "register.ambiguousTitle",
        "register.ambiguousMessage",
        true,
        true
    );
}

function showPendingRegistration(email) {
    setPendingRegistration();
    setResendEmail(email);
    setFormDisabled(true);
    showResult(
        "register.pendingTitle",
        "register.pendingMessage",
        true,
        true
    );
}

function getCallbackInfo() {
    if (
        window.NOVEXION_AUTH_CALLBACK_CONTEXT
    ) {
        return window.NOVEXION_AUTH_CALLBACK_CONTEXT;
    }

    const searchParams = new URLSearchParams(
        window.location.search
    );
    const hashParams = new URLSearchParams(
        window.location.hash.replace(/^#/, "")
    );

    const code = searchParams.get("code");
    const tokenHash =
        searchParams.get("token_hash")
        ?? hashParams.get("token_hash");
    const accessToken =
        hashParams.get("access_token");
    const error =
        searchParams.get("error")
        ?? hashParams.get("error");
    const errorCode =
        searchParams.get("error_code")
        ?? hashParams.get("error_code");
    const errorDescription =
        searchParams.get("error_description")
        ?? hashParams.get("error_description");

    return {
        hasCallback:
            Boolean(code || tokenHash || accessToken),
        hasError:
            Boolean(error || errorCode || errorDescription),
        error,
        errorCode,
        errorDescription
    };
}

function handleCallbackError(error) {
    const code = String(
        error?.errorCode
        ?? error?.error
        ?? ""
    ).toLowerCase();

    if (
        code.includes("expired")
        || code.includes("otp_expired")
    ) {
        showResult(
            "register.authExpiredTitle",
            "register.authExpiredMessage"
        );
        return;
    }

    showResult(
        "register.authFailedTitle",
        "register.authFailedMessage"
    );
}

function setPendingRegistration() {
    try {
        sessionStorage.setItem(
            PENDING_REGISTRATION_KEY,
            "1"
        );
    } catch {
        // Registration can continue without pending-state restoration.
    }
}

function clearPendingRegistration() {
    try {
        sessionStorage.removeItem(PENDING_REGISTRATION_KEY);
    } catch {
        // No pending state is available.
    }
}

function hasPendingRegistration() {
    try {
        return (
            sessionStorage.getItem(PENDING_REGISTRATION_KEY)
            === "1"
        );
    } catch {
        return false;
    }
}

function setConfirmedRegistration() {
    try {
        sessionStorage.setItem(
            CONFIRMED_REGISTRATION_KEY,
            "1"
        );
    } catch {
        // Authentication is still based on Supabase state.
    }
}

function clearConfirmedRegistration() {
    try {
        sessionStorage.removeItem(CONFIRMED_REGISTRATION_KEY);
    } catch {
        // No confirmed state is available.
    }
}

function hasConfirmedRegistration() {
    try {
        return (
            sessionStorage.getItem(CONFIRMED_REGISTRATION_KEY)
            === "1"
        );
    } catch {
        return false;
    }
}

function handleAuthenticatedSession(session) {
    if (
        callbackError
        || callbackAuthResolved
        || !session?.user
    ) {
        return;
    }

    const emailConfirmed =
        Boolean(session.user.email_confirmed_at);

    if (!emailConfirmed) {
        showPendingRegistration(session.user.email ?? "");
        return;
    }

    callbackAuthResolved = true;
    registrationConfirmed = true;
    clearPendingRegistration();
    setConfirmedRegistration();
    setFormDisabled(true);
    showResult(
        "register.authSuccessTitle",
        "register.authSuccessMessage",
        true
    );
}

function clearAuthCheckTimer() {
    if (authCheckTimer !== null) {
        window.clearTimeout(authCheckTimer);
        authCheckTimer = null;
    }
}

function showAuthCheckFailure() {
    if (
        callbackError
        || callbackAuthResolved
    ) {
        return;
    }

    showResult(
        "register.authCheckFailedTitle",
        "register.authCheckFailedMessage"
    );
}

async function checkCallbackSession() {
    if (callbackError || !callbackInfo?.hasCallback) {
        return;
    }

    setStatus("register.authChecking");

    try {
        const { data, error } =
            await supabase.auth.getSession();

        if (callbackError || callbackAuthResolved) {
            return;
        }

        if (error) {
            clearAuthCheckTimer();
            showResult(
                "register.authCheckFailedTitle",
                "register.authCheckFailedMessage"
            );
            return;
        }

        if (data?.session) {
            handleAuthenticatedSession(data.session);
            clearAuthCheckTimer();
            return;
        }

        authCheckTimer = window.setTimeout(
            showAuthCheckFailure,
            AUTH_CHECK_TIMEOUT_MS
        );
    } catch {
        if (callbackError || callbackAuthResolved) {
            return;
        }

        clearAuthCheckTimer();
        showResult(
            "register.authCheckFailedTitle",
            "register.authCheckFailedMessage"
        );
    }
}

async function restoreConfirmedRegistration() {
    try {
        const { data, error } =
            await supabase.auth.getSession();

        if (
            error
            || !data?.session?.user
            || !data.session.user.email_confirmed_at
        ) {
            clearConfirmedRegistration();
            restorePendingRegistration();
            return;
        }

        registrationConfirmed = true;
        setFormDisabled(true);
        showResult(
            "register.authSuccessTitle",
            "register.authSuccessMessage",
            true
        );
    } catch {
        clearConfirmedRegistration();
        restorePendingRegistration();
    }
}

function restorePendingRegistration() {
    if (
        callbackError
        || callbackInfo?.hasCallback
        || hasConfirmedRegistration()
    ) {
        return;
    }

    if (hasPendingRegistration()) {
        setFormDisabled(true);
        showResult(
            "register.pendingTitle",
            "register.pendingMessage",
            true,
            true
        );
    }
}

async function handleSubmit(event) {
    event.preventDefault();

    if (submitting || registrationConfirmed) {
        return;
    }

    const values = validateForm();

    if (!values) {
        return;
    }

    setSubmitting(true);

    try {
        const { data, error } =
            await supabase.auth.signUp({
                email: values.email,
                password: values.password,
                options: {
                    data: {
                        username: values.username
                    },
                    emailRedirectTo: EMAIL_REDIRECT_URL
                }
            });

        if (error) {
            if (isEmailDuplicateError(error)) {
                showAmbiguousRegistration(values.email);
                setSubmitting(false);
                return;
            }

            showError(getAuthErrorKey(error));
            setSubmitting(false);
            return;
        }

        setSubmitting(false);

        if (data?.session?.user) {
            if (data.session.user.email_confirmed_at) {
                registrationConfirmed = true;
                clearPendingRegistration();
                setConfirmedRegistration();
                setFormDisabled(true);
                showResult(
                    "register.authSuccessTitle",
                    "register.authSuccessMessage",
                    true
                );
                return;
            }

            showPendingRegistration(values.email);
            return;
        }

        if (data?.user) {
            showAmbiguousRegistration(values.email);
            return;
        }

        showAmbiguousRegistration(values.email);
    } catch {
        showError("register.errors.network");
        setSubmitting(false);
    }
}

async function handleResend(event) {
    event.preventDefault();

    if (resending) {
        return;
    }

    const email = resendEmailElement.value.trim();

    if (
        !email
        || !resendEmailElement.validity.valid
    ) {
        setResendStatus(
            "register.resendErrors.email"
        );
        resendEmailElement.focus();
        return;
    }

    resending = true;
    resendButton.disabled = true;
    resendButton.setAttribute("aria-busy", "true");
    resendEmailElement.disabled = true;
    setResendStatus("register.resending");

    try {
        const { error } =
            await supabase.auth.resend({
                type: "signup",
                email,
                options: {
                    emailRedirectTo: EMAIL_REDIRECT_URL
                }
            });

        if (error) {
            const message =
                String(error.message ?? "").toLowerCase();
            const status = Number(error.status);

            if (
                message.includes("rate limit")
                || message.includes("too many")
                || status === 429
            ) {
                setResendStatus(
                    "register.resendErrors.rateLimited"
                );
            } else if (
                message.includes("network")
                || message.includes("fetch")
            ) {
                setResendStatus(
                    "register.resendErrors.network"
                );
            } else {
                setResendStatus(
                    "register.resendGeneric"
                );
            }
        } else {
            setResendStatus(
                "register.resendGeneric"
            );
        }
    } catch {
        setResendStatus(
            "register.resendErrors.network"
        );
    } finally {
        resending = false;
        resendButton.disabled = false;
        resendButton.setAttribute("aria-busy", "false");
        resendEmailElement.disabled = false;
    }
}

resendButton.addEventListener("click", handleResend);

function initializeAuthCallback() {
    callbackInfo = getCallbackInfo();

    callbackError = callbackInfo.hasError
        ? {
            error: callbackInfo.error,
            errorCode: callbackInfo.errorCode,
            description: callbackInfo.errorDescription
        }
        : null;

    if (callbackError) {
        clearAuthCheckTimer();
        clearPendingRegistration();
        clearConfirmedRegistration();
        handleCallbackError(callbackError);
    }

    const { data } = supabase.auth.onAuthStateChange(
        (event, session) => {
            if (callbackError) {
                return;
            }

            if (
                (
                    event === "SIGNED_IN"
                    || event === "INITIAL_SESSION"
                    || event === "USER_UPDATED"
                )
                && callbackInfo?.hasCallback
            ) {
                clearAuthCheckTimer();
                handleAuthenticatedSession(session);
                return;
            }

            if (event === "SIGNED_OUT") {
                clearConfirmedRegistration();
                clearPendingRegistration();
                registrationConfirmed = false;

                if (
                    callbackInfo?.hasCallback
                    && !callbackError
                ) {
                    showAuthCheckFailure();
                }
            }
        }
    );

    authStateSubscription = data.subscription;
}

form.addEventListener("submit", handleSubmit);

document.addEventListener("DOMContentLoaded", () => {
    initializeAuthCallback();

    if (callbackError) {
        return;
    }

    if (callbackInfo?.hasCallback) {
        checkCallbackSession();
        return;
    }

    if (hasConfirmedRegistration()) {
        restoreConfirmedRegistration();
        return;
    }

    restorePendingRegistration();
});

document.addEventListener("languageReady", () => {
    updateDynamicTranslations();
});

document.addEventListener("languageChanged", () => {
    updateDynamicTranslations();
});

window.addEventListener("beforeunload", () => {
    clearAuthCheckTimer();
    authStateSubscription?.unsubscribe();
});
