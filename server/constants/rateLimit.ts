export const FLAGS_RATE_LIMIT = 100;
export const FLAGS_RATE_WINDOW_SECONDS = 60;

export const FAILED_AUTH_LIMIT = 20;
export const FAILED_AUTH_WINDOW_SECONDS = 60;

export const INVITE_ACCEPT_LIMIT = 10;
export const INVITE_ACCEPT_WINDOW_SECONDS = 60 * 60;

// Sign-in attempts per 15-minute window
export const LOGIN_WINDOW_SECONDS = 15 * 60;
export const LOGIN_LIMIT_PER_EMAIL_AND_IP = 5; // guessing one account from one place
export const LOGIN_LIMIT_PER_IP = 20; // trying many accounts from one place
export const LOGIN_LIMIT_PER_EMAIL = 50; // one account attacked from many places

export const SIGNUP_LIMIT = 5;
export const SIGNUP_WINDOW_SECONDS = 60 * 60;
