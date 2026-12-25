
const BREVO_URL = 'https://api.brevo.com/v3/smtp/email';
const EMAIL_TIMEOUT = 15000;

export async function sendMail({ to, subject, text, html }) {
  // Validate email input
  if (
    !to ||
    typeof to !== 'string' ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)
  ) {
    throw new Error('A valid recipient email address is required.');
  }

  if (!subject || typeof subject !== 'string') {
    throw new Error('Email subject is required.');
  }

  if (
    (!text || typeof text !== 'string') &&
    (!html || typeof html !== 'string')
  ) {
    throw new Error('Email content is required.');
  }

  // Validate Brevo configuration
  const apiKey = process.env.BREVO_API_KEY;
  const senderEmail = process.env.BREVO_SENDER_EMAIL;
  const senderName = process.env.BREVO_SENDER_NAME;

  if (!apiKey || !senderEmail || !senderName) {
    throw new Error('Email service configuration is incomplete.');
  }

  // Create request timeout
  const controller = new AbortController();
  const timeout = setTimeout(
    () => controller.abort(),
    EMAIL_TIMEOUT
  );

  try {
    const response = await fetch(BREVO_URL, {
      method: 'POST',
      headers: {
        accept: 'application/json',
        'api-key': apiKey,
        'content-type': 'application/json'
      },
      body: JSON.stringify({
        sender: {
          name: senderName,
          email: senderEmail
        },
        to: [{ email: to }],
        subject,
        ...(text ? { textContent: text } : {}),
        ...(html ? { htmlContent: html } : {})
      }),
      signal: controller.signal
    });

    const responseText = await response.text();

    if (!response.ok) {
      // Avoid exposing API keys or sensitive response details
      console.error('Brevo email request failed:', response.status);

      throw new Error(
        `Email service rejected the request (HTTP ${response.status}).`
      );
    }

    let result = {};

    if (responseText) {
      try {
        result = JSON.parse(responseText);
      } catch {
        throw new Error('Email service returned an invalid response.');
      }
    }

    return {
      mode: 'brevo',
      delivered: true,
      messageId: result.messageId || null
    };

  } catch (error) {
    if (error.name === 'AbortError') {
      throw new Error('Email request timed out.');
    }

    throw error;

  } finally {
    clearTimeout(timeout);
  }
}
