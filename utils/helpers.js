const { customAlphabet } = require('nanoid');

// Generate 8-character alphanumeric group code
const generateGroupCode = () => {
  const alphabet = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const nanoid = customAlphabet(alphabet, 8);
  return nanoid();
};

// Generate 6-digit OTP
const generateOTP = () => {
  return Math.floor(100000 + Math.random() * 900000).toString();
};

// Calculate EMI
const calculateEMI = (principal, rate, tenureMonths) => {
  if (rate === 0) {
    return principal / tenureMonths;
  }
  const monthlyRate = rate / 100 / 12;
  const emi = (principal * monthlyRate * Math.pow(1 + monthlyRate, tenureMonths)) /
    (Math.pow(1 + monthlyRate, tenureMonths) - 1);
  return Math.round(emi);
};

// Generate EMI schedule
const generateEMISchedule = (principal, rate, tenureMonths, startDate) => {
  const emiAmount = calculateEMI(principal, rate, tenureMonths);
  const schedule = [];
  const date = new Date(startDate);

  for (let i = 0; i < tenureMonths; i++) {
    const dueDate = new Date(date);
    dueDate.setMonth(date.getMonth() + i + 1);
    schedule.push({
      dueDate,
      amount: emiAmount,
      paid: false,
    });
  }

  return schedule;
};

// Validate Indian phone number
const validateIndianPhone = (phone) => {
  const cleaned = phone.replace(/[^0-9]/g, '');
  return cleaned.length === 10 || (cleaned.length === 13 && cleaned.startsWith('91'));
};

module.exports = {
  generateGroupCode,
  generateOTP,
  calculateEMI,
  generateEMISchedule,
  validateIndianPhone,
};

