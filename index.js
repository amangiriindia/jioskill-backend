require('dotenv').config();
const express = require('express');
const nodemailer = require('nodemailer');
const cors = require('cors');

const app = express();

// Configure CORS for React frontend
app.use(cors({
  origin: 'http://localhost:3000',
  credentials: true
}));

app.use(express.json({ limit: '10mb' }));

// Root route to confirm server is running
app.get('/', (req, res) => {
  res.status(200).send('Jioskill Backend is running');
});


    console.log(process.env.GMAIL_USER);

        console.log(process.env.GMAIL_PASS);
// Test email credentials route
app.get('/test-email', async (req, res) => {
  try {
    // Try Gmail first, then fallback to Outlook
    let transporter;
    let provider = 'unknown';
    
    if (process.env.GMAIL_PASS && process.env.GMAIL_USER) {
      transporter = nodemailer.createTransport({
        service: 'gmail',
        auth: {
          user: process.env.GMAIL_USER,
          pass: process.env.GMAIL_PASS,
        },
      });
      provider = 'Gmail';
    } else if (process.env.OUTLOOK_PASS && process.env.OUTLOOK_USER) {
      transporter = nodemailer.createTransport({
        host: 'smtp-mail.outlook.com',
        port: 587,
        secure: false,
        auth: {
          user: process.env.OUTLOOK_USER,
          pass: process.env.OUTLOOK_PASS,
        },
      });
      provider = 'Outlook';
    } else {
      throw new Error('No email credentials found in environment variables');
    }
    
    await transporter.verify();
    res.status(200).json({ 
      status: `${provider} connection successful`,
      provider: provider 
    });
  } catch (error) {
    console.error('Email connection failed:', error);
    res.status(500).json({ 
      status: 'Email connection failed', 
      error: error.message,
      code: error.code 
    });
  }
});

// Create transporter based on available credentials
const createTransporter = () => {
  if (process.env.GMAIL_PASS && process.env.GMAIL_USER) {
    console.log('Using Gmail transporter');
    return nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: process.env.GMAIL_USER,
        pass: process.env.GMAIL_PASS,
      },
    });
  } else if (process.env.OUTLOOK_PASS && process.env.OUTLOOK_USER) {
    console.log('Using Outlook transporter');
    return nodemailer.createTransport({
      host: 'smtp-mail.outlook.com',
      port: 587,
      secure: false,
      auth: {
        user: process.env.OUTLOOK_USER,
        pass: process.env.OUTLOOK_PASS,
      },
    });
  } else {
    throw new Error('No valid email credentials found');
  }
};

const emailTemplates = {
  welcome: {
    subject: 'Welcome to Jioskill, {{name}}!',
    body: 'Dear {{name}}, welcome to Jioskill! We\'re excited to have you apply for the {{position}} role.',
  },
  feedback_request: {
    subject: 'We Value Your Feedback, {{name}}',
    body: 'Dear {{name}}, thank you for applying for {{position}}. Please provide feedback: [Feedback Link].',
  },
  password_reset: {
    subject: 'Reset Your Jioskill Password',
    body: 'Dear {{name}}, click [Reset Link] to reset your password for the {{position}} application.',
  },
  offer_letter: {
    subject: 'Offer Letter from Jioskill',
    body: 'Dear {{name}}, please find your offer letter attached for the {{position}} role.',
  },
  contact_us: {
    subject: 'Thank You for Contacting Jioskill',
    body: 'Dear {{name}}, thank you for reaching out regarding {{position}}. We\'ll get back to you soon.',
  },
  auto_reply: {
    subject: 'Application Received for {{position}}',
    body: 'Dear {{name}}, we\'ve received your application for {{position}}. We\'ll review and respond soon.',
  },
  one_time_password: {
    subject: 'Your Jioskill OTP',
    body: 'Dear {{name}}, your OTP for {{position}} application is [OTP].',
  },
  order_confirmation: {
    subject: 'Application Confirmation for {{position}}',
    body: 'Dear {{name}}, your application for {{position}} has been confirmed.',
  },
};

app.post('/send-email', async (req, res) => {
    console.log()
  console.log('Received email request:', { 
    name: req.body.name, 
    position: req.body.position, 
    email: req.body.email, 
    templateId: req.body.templateId,
    hasAttachment: !!req.body.attachment 
  });

  const { name, position, email, templateId, attachment } = req.body;

  // Validate required fields
  if (!name || !position || !email || !templateId) {
    console.error('Missing required fields:', { name, position, email, templateId });
    return res.status(400).json({ 
      error: 'Missing required fields',
      received: { name: !!name, position: !!position, email: !!email, templateId: !!templateId }
    });
  }

  // Validate email format
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    console.error('Invalid email format:', email);
    return res.status(400).json({ error: 'Invalid email format' });
  }

  const template = emailTemplates[templateId] || emailTemplates['auto_reply'];
  const subject = template.subject.replace(/\{\{name\}\}/g, name).replace(/\{\{position\}\}/g, position);
  const body = template.body.replace(/\{\{name\}\}/g, name).replace(/\{\{position\}\}/g, position);

  // Determine sender email
  const senderEmail = process.env.GMAIL_USER || process.env.OUTLOOK_USER || 'jioskill.team@gmail.com';

  const mailOptions = {
    from: `"Jioskill Team" <${senderEmail}>`,
    to: email,
    subject,
    text: body,
    html: `<p>${body.replace(/\n/g, '<br>')}</p>`,
  };

  // Add attachment if provided
  if (attachment) {
    try {
      if (typeof attachment !== 'string') {
        throw new Error('Attachment must be a base64 string');
      }
      
      mailOptions.attachments = [{
        filename: 'offer_letter.pdf',
        content: Buffer.from(attachment, 'base64'),
        contentType: 'application/pdf'
      }];
      
      console.log('PDF attachment added, size:', Buffer.from(attachment, 'base64').length, 'bytes');
    } catch (attachmentError) {
      console.error('Error processing attachment:', attachmentError.message);
      return res.status(400).json({ error: 'Invalid PDF attachment' });
    }
  }

  try {

    console.log(process.env.GMAIL_USER);

        console.log(process.env.GMAIL_PASS);
    console.log('Attempting to send email to:', email);
    
    const transporter = createTransporter();
    await transporter.verify();
    console.log('Email connection verified successfully');
    
    const info = await transporter.sendMail(mailOptions);
    console.log('Email sent successfully:', info.messageId);
    
    res.status(200).json({ 
      message: 'Email sent successfully',
      messageId: info.messageId 
    });
  } catch (err) {
    console.error('Detailed Email Error:');
    console.error('Error message:', err.message);
    console.error('Error code:', err.code);
    console.error('Error stack:', err.stack);
    
    // Provide specific error messages based on error codes
    let errorMessage = 'Failed to send email';
    let suggestions = [];

    console.log(process.env.GMAIL_USER);

        console.log(process.env.GMAIL_PASS);
    if (err.code === 'EAUTH') {
      errorMessage = 'Email authentication failed';
      if (process.env.GMAIL_USER) {


        

     

        
        suggestions.push('For Gmail: Make sure 2FA is enabled and use App Password');
        suggestions.push('Try regenerating your Gmail App Password');
      }
      if (process.env.OUTLOOK_USER) {
        suggestions.push('For Outlook: Use your regular Microsoft account password');
      }
    } else if (err.code === 'EMESSAGE') {
      errorMessage = 'Email message format error';
    } else if (err.code === 'ECONNECTION') {
      errorMessage = 'Failed to connect to email server';
    }
    
    res.status(500).json({ 
      error: errorMessage,
      details: err.message,
      code: err.code,
      suggestions: suggestions
    });
  }
});

// Handle 404 for undefined routes
app.use((req, res) => {
  res.status(404).send('Route not found');
});

const PORT = process.env.PORT || 5001;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  
  if (process.env.GMAIL_USER) {
    console.log('Gmail User:', process.env.GMAIL_USER);
    console.log('Gmail Pass configured:', !!process.env.GMAIL_PASS);
  }
  
  if (process.env.OUTLOOK_USER) {
    console.log('Outlook User:', process.env.OUTLOOK_USER);
    console.log('Outlook Pass configured:', !!process.env.OUTLOOK_PASS);
  }
  
  if (!process.env.GMAIL_USER && !process.env.OUTLOOK_USER) {
    console.log('⚠️  No email credentials found in .env file');
  }
});