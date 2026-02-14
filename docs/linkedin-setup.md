# LinkedIn API Setup Guide

This guide walks you through connecting WInTheChat to LinkedIn for posting content directly from the Manager portal.

## Prerequisites

- A [LinkedIn](https://www.linkedin.com/) account
- The WInTheChat backend running locally on port `8000`

## Step 1: Create a LinkedIn App

1. Go to [LinkedIn Developers](https://www.linkedin.com/developers/apps) and sign in.
2. Click **Create app**.
3. Fill in the required fields:
   - **App name**: e.g. `WInTheChat`
   - **LinkedIn Page**: Select or create a company page (required by LinkedIn)
   - **Logo**: Upload any image
4. Click **Create app**.

## Step 2: Configure App Permissions

1. In your app dashboard, go to the **Products** tab.
2. Request access to **Share on LinkedIn** (provides `w_member_social` scope).
3. Go to the **Auth** tab and verify the following scopes are listed under **OAuth 2.0 Scopes**:
   - `openid`
   - `profile`
   - `w_member_social`

## Step 3: Set the Redirect URL

1. In the **Auth** tab, find **Authorized redirect URLs for your app**.
2. Add the following URL exactly:
   ```
   http://localhost:8000/api/linkedin/callback
   ```
3. Click **Update** / **Save**.

> **Important:** The redirect URL must match exactly — no trailing slash, `http` not `https`, and the path must be `/api/linkedin/callback`.

## Step 4: Add Credentials to `.env`

Copy your **Client ID** and **Client Secret** from the **Auth** tab, then add them to your root `.env` file:

```env
LINKEDIN_CLIENT_ID=your-client-id
LINKEDIN_CLIENT_SECRET=your-client-secret
LINKEDIN_REDIRECT_URI=http://localhost:8000/api/linkedin/callback
```

## Step 5: Run the OAuth Flow

1. Start (or restart) the backend:
   ```bash
   # from the project root
   python -m uvicorn backend.app.main:app --port 8000
   ```
2. Open your browser and navigate to:
   ```
   http://localhost:8000/api/linkedin/auth
   ```
3. You will be redirected to LinkedIn's consent screen. Click **Allow**.
4. After approving, you'll see a page displaying your **access token**.

## Step 6: Save the Access Token

Copy the token from the page and add it to your `.env`:

```env
LINKEDIN_ACCESS_TOKEN=your-access-token-here
```

Then **restart the backend** so it picks up the new token.

## Step 7: Verify

You should now be able to post to LinkedIn from the Manager portal's **Live Preview** panel by selecting LinkedIn as the platform and clicking **Post**.

## Token Expiry

LinkedIn access tokens expire after approximately **60 days**. When the token expires, you'll see a `401` error. To refresh:

1. Remove the old `LINKEDIN_ACCESS_TOKEN` from `.env`.
2. Repeat **Step 5** and **Step 6** to get a new token.

## Troubleshooting

| Error | Cause | Fix |
|---|---|---|
| `redirect_uri does not match the registered value` | Redirect URL mismatch between `.env` and LinkedIn portal | Ensure both have exactly `http://localhost:8000/api/linkedin/callback` |
| `Missing authorization code` | LinkedIn didn't return a code (usually due to redirect mismatch) | Check redirect URL in LinkedIn portal and `.env` |
| `No LinkedIn access token configured` | Token not set or backend not restarted | Add `LINKEDIN_ACCESS_TOKEN` to `.env` and restart the backend |
| `401 Unauthorized` on post | Token expired or invalid | Re-run the OAuth flow (Steps 5-6) |
