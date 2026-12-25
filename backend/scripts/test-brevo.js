
import 'dotenv/config';
import { sendMail } from '../src/services/email.js';

async function testBrevo() {
  try {
    const result = await sendMail({
      to: 'srikeerthigorripati@gmail.com',
      subject: 'ATS Recruitment Platform - Test',
      text: 'Congratulations! Your ATS email service is connected to Brevo successfully.'
    });

    console.log('Email service response:', result);
  } catch (error) {
    console.error('Email sending failed:', error.message);
  }
}

testBrevo();
