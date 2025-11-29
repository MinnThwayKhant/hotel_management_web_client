# Frontend Stripe Setup Guide

## Required Environment Variable

You need to add the Stripe publishable key to your frontend environment variables.

### Step 1: Create `.env.local` file

In the `hotel_management_web_client` folder, create a file named `.env.local`:

```env
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_51Q0pbmFBtY57UaRLMWPtXQvi6ckLpBoiu9Yjqgvp8eSCCSnCPFXnewkKhMJIciWoByxhEicv6CXyhA1Vq1dmmkSs00hDPdEu5B
```

**Important:** 
- Replace `pk_test_...` with your actual Stripe publishable key from the Stripe Dashboard
- The key should start with `pk_test_` for test mode or `pk_live_` for production
- Get it from: Stripe Dashboard → Developers → API keys

### Step 2: Restart Your Frontend Server

After creating/updating `.env.local`:

1. **Stop** your frontend server (Ctrl+C)
2. **Restart** it:
   ```powershell
   npm run dev
   ```

### Step 3: Verify

1. Open your browser console
2. Navigate to the payment page
3. You should **NOT** see the warning: "Stripe publishable key is missing"
4. The payment form should load correctly

## Troubleshooting

### Still seeing "Stripe Payment Not Available" error?

1. **Check the file name:** Must be `.env.local` (not `.env` or `.env.local.txt`)
2. **Check the variable name:** Must be exactly `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`
3. **Restart the server:** Environment variables are only loaded on server start
4. **Check for typos:** Make sure there are no spaces around the `=` sign
5. **Verify the key:** Make sure you're using the publishable key (starts with `pk_`), not the secret key (starts with `sk_`)

### File Location

The `.env.local` file should be in:
```
hotel_management_web_client/
├── .env.local          ← Create this file here
├── package.json
├── src/
└── ...
```

### Example `.env.local` File

```env
# Stripe Configuration
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_51Q0pbmFBtY57UaRLMWPtXQvi6ckLpBoiu9Yjqgvp8eSCCSnCPFXnewkKhMJIciWoByxhEicv6CXyhA1Vq1dmmkSs00hDPdEu5B

# API Base URL (if needed)
NEXT_PUBLIC_API_BASE_URL=http://localhost:3000/api
```

## Security Notes

- ✅ `.env.local` is already in `.gitignore` - your keys won't be committed
- ✅ Publishable keys are safe to use in frontend code
- ❌ Never commit secret keys (they start with `sk_`)
- ❌ Never expose secret keys in frontend code

