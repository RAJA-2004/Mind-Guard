require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const Doctor = require('../models/Doctor');
const Admin = require('../models/Admin');

async function createDemoAccounts() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('Creating demo accounts...\n');
    
    // Create demo admin
    let admin = await Admin.findOne({ email: 'admin@mindguard.com' });
    if (!admin) {
      admin = new Admin({
        email: 'admin@mindguard.com',
        password: 'admin123',
        fullName: 'Demo Admin',
        username: 'demo_admin',
        role: 'super_admin'
      });
      await admin.save();
      console.log('✅ Admin created: admin@mindguard.com / admin123');
    } else {
      console.log('ℹ️  Admin exists: admin@mindguard.com');
    }
    
    // Create demo patient
    let patient = await User.findOne({ email: 'patient@mindguard.com' });
    if (!patient) {
      patient = new User({
        username: 'Demo Patient',
        email: 'patient@mindguard.com',
        password: 'patient123', // Will be hashed by the pre-save hook
        age: 25,
        gender: 'other'
      });
      await patient.save();
      console.log('✅ Patient created: patient@mindguard.com / patient123');
    } else {
      console.log('ℹ️  Patient exists: patient@mindguard.com');
    }
    
    // Create demo doctor
    let doctor = await Doctor.findOne({ email: 'doctor@mindguard.com' });
    if (!doctor) {
      doctor = new Doctor({
        fullName: 'Dr. Demo Doctor',
        email: 'doctor@mindguard.com',
        password: 'doctor123', // Will be hashed by the pre-save hook
        phoneNumber: '+1234567890',
        licenseNumber: 'DEMO123456',
        specialization: 'Psychiatry',
        yearsOfExperience: 5,
        hospital: 'Demo Hospital',
        isVerified: true,
        address: {
          city: 'Demo City',
          state: 'Demo State',
          country: 'Demo Country'
        }
      });
      await doctor.save();
      console.log('✅ Doctor created: doctor@mindguard.com / doctor123');
    } else {
      console.log('ℹ️  Doctor exists: doctor@mindguard.com');
      // Update to verified if not
      if (!doctor.isVerified) {
        doctor.isVerified = true;
        await doctor.save();
        console.log('   ✅ Set as verified');
      }
    }
    
    console.log('\n' + '='.repeat(50));
    console.log('       DEMO LOGIN CREDENTIALS');
    console.log('='.repeat(50) + '\n');
    
    console.log('👤 PATIENT:');
    console.log('   Email:    patient@mindguard.com');
    console.log('   Password: patient123\n');
    
    console.log('👨‍⚕️  DOCTOR:');
    console.log('   Email:    doctor@mindguard.com');
    console.log('   Password: doctor123\n');
    
    console.log('👑 ADMIN:');
    console.log('   Email:    admin@mindguard.com');
    console.log('   Password: admin123\n');
    
    console.log('='.repeat(50));
    console.log('✅ All demo accounts are ready!');
    console.log('='.repeat(50) + '\n');
    
    process.exit(0);
  } catch (err) {
    console.error('❌ Error:', err.message);
    process.exit(1);
  }
}

createDemoAccounts();
