const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const path = require('path');
const cluster = require('cluster');
const numCPUs = require('os').cpus().length;
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 8000;
const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/quickshopp';

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '../frontend/dist')));

// Cluster-Aware Server Startup
if (cluster.isPrimary) {
  console.log(`[Primary CPU] Process ${process.pid} is running`);

  // Connect to MongoDB and seed database on Primary
  mongoose.connect(MONGO_URI)
    .then(async () => {
      console.log('Primary connected to MongoDB. Initializing database seeding...');
      await initDb();

      console.log(`Spawning ${numCPUs} clustered server workers...`);
      for (let i = 0; i < numCPUs; i++) {
        cluster.fork();
      }

      cluster.on('exit', (worker, code, signal) => {
        console.log(`Worker process ${worker.process.pid} died. Spawning replacement...`);
        cluster.fork();
      });
    })
    .catch(err => {
      console.error('Primary database connection failed:', err);
      process.exit(1);
    });
} else {
  // Worker Process - Connects to DB and listens
  mongoose.connect(MONGO_URI)
    .then(() => {
      // Start server on worker
      app.listen(PORT, () => {
        console.log(`[Worker CPU] Process ${process.pid} listening on port ${PORT}`);
      });
    })
    .catch(err => {
      console.error(`Worker process ${process.pid} failed to connect to MongoDB:`, err);
    });
}

// Schemas & Models
const userSchema = new mongoose.Schema({
  _id: { type: String, required: true },
  email: { type: String, unique: true, required: true },
  password: { type: String, required: true },
  name: { type: String, required: true },
  role: { type: String, required: true },
  phone: { type: String, required: true },
  status: { type: String, default: 'active' },
  // Rider credentials (optional, only filled for delivery role)
  licenseNumber: { type: String, default: "" },
  licensePhoto: { type: String, default: "" },
  vehicleType: { type: String, default: "" }, // bicycle, scooter, motorcycle, auto, car
  rcNumber: { type: String, default: "" },
  rcPhoto: { type: String, default: "" },
  vehicleNumber: { type: String, default: "" },
  vehiclePhoto: { type: String, default: "" }
});

const shopSchema = new mongoose.Schema({
  _id: { type: String, required: true },
  owner_id: { type: String, ref: 'User', required: true },
  name: { type: String, required: true },
  category: { type: String, required: true },
  description: { type: String },
  image: { type: String },
  rating: { type: Number, default: 5.0 },
  address: { type: String, default: "" },
  location: {
    type: { type: String, enum: ['Point'], default: 'Point' },
    coordinates: { type: [Number], required: true } // [longitude, latitude]
  }
});
shopSchema.index({ location: '2dsphere' });

const itemSchema = new mongoose.Schema({
  _id: { type: String, required: true },
  shop_id: { type: String, ref: 'Shop', required: true },
  name: { type: String, required: true },
  description: { type: String },
  price: { type: Number, required: true },
  quantity: { type: Number, required: true },
  image: { type: String }
});
itemSchema.index({ shop_id: 1 });

const orderItemSchema = new mongoose.Schema({
  item_id: { type: String, required: true },
  name: { type: String, required: true },
  price: { type: Number, required: true },
  quantity: { type: Number, required: true }
});

const orderSchema = new mongoose.Schema({
  _id: { type: String, required: true },
  customer_id: { type: String, ref: 'User', required: true },
  customer_name: { type: String, required: true },
  shop_id: { type: String, ref: 'Shop', required: true },
  shop_name: { type: String, required: true },
  subtotal: { type: Number, required: true },
  delivery_fee: { type: Number, default: 50.00 },
  total: { type: Number, required: true },
  address: { type: String, required: true },
  status: { type: String, required: true }, // pending, preparing, ready, delivering, delivered
  delivery_boy_id: { type: String, ref: 'User', default: null },
  delivery_boy_name: { type: String, default: null },
  timestamp: { type: String, required: true },
  items: [orderItemSchema]
});
orderSchema.index({ customer_id: 1 });
orderSchema.index({ shop_id: 1 });

const categorySchema = new mongoose.Schema({
  _id: { type: String, required: true }, // e.g. "grocery"
  name: { type: String, required: true } // e.g. "Grocery"
});

const otpSchema = new mongoose.Schema({
  emailOrPhone: { type: String, required: true },
  code: { type: String, required: true },
  createdAt: { type: Date, default: Date.now, expires: 300 } // Auto-purges in 5 mins
});

const smsLogSchema = new mongoose.Schema({
  to: { type: String, required: true },
  message: { type: String, required: true },
  timestamp: { type: Date, default: Date.now }
});

const User = mongoose.model('User', userSchema);
const Shop = mongoose.model('Shop', shopSchema);
const Item = mongoose.model('Item', itemSchema);
const Order = mongoose.model('Order', orderSchema);
const Category = mongoose.model('Category', categorySchema);
const Otp = mongoose.model('Otp', otpSchema);
const SmsLog = mongoose.model('SmsLog', smsLogSchema);

// SMS Logging Helper
async function sendSMS(to, message) {
  console.log(`\n==================================================`);
  console.log(`[SMS OUTBOX] TO: ${to}`);
  console.log(`MESSAGE: "${message}"`);
  console.log(`==================================================\n`);
  try {
    const log = new SmsLog({ to, message });
    await log.save();
  } catch (err) {
    console.error('Error saving SMS log:', err);
  }
}

// Database Seeding Logic
async function initDb() {
  try {
    // 1. Seed Categories
    const categoryCount = await Category.countDocuments();
    if (categoryCount === 0) {
      console.log('Seeding initial dynamic categories...');
      const defaultCategories = [
        { _id: 'grocery', name: 'Grocery' },
        { _id: 'food', name: 'Restaurant' },
        { _id: 'pharmacy', name: 'Pharmacy' },
        { _id: 'sweets', name: 'Sweets & Bakery' }
      ];
      await Category.insertMany(defaultCategories);
      console.log('Initial categories seeded successfully.');
    }

    // Seed & Sync Default Users (Upsert missing accounts)
    const mockUsers = [
      { _id: "u-admin", email: "admin@swiftdrop.com", password: "admin123", name: "System Admin", role: "admin", phone: "+919999999999", status: "active" },
      { _id: "u-admin1", email: "ankitrtu26@gmail.com", password: "admin123", name: "System Admin1", role: "admin", phone: "+919782186051", status: "active" },
      { _id: "u-grocer", email: "grocer@swiftdrop.com", password: "pass123", name: "Arthur Dent", role: "shopkeeper", phone: "+919876543210", status: "active" },
      { _id: "u-chef", email: "chef@swiftdrop.com", password: "pass123", name: "Chef Ramsay", role: "shopkeeper", phone: "+919876543211", status: "active" },
      { _id: "u-pharma", email: "pharma@swiftdrop.com", password: "pass123", name: "Dr. Elizabeth", role: "shopkeeper", phone: "+919876543212", status: "active" },
      { _id: "u-rider1", email: "rider1@swiftdrop.com", password: "pass123", name: "Speedy Gonzalez", role: "delivery", phone: "+919876543213", status: "active" },
      { _id: "u-rider2", email: "rider2@swiftdrop.com", password: "pass123", name: "Flash Gordon", role: "delivery", phone: "+919876543214", status: "active" },
      { _id: "u-customer", email: "customer@swiftdrop.com", password: "pass123", name: "Alice Cooper", role: "customer", phone: "+919876543215", status: "active" }
    ];

    for (const userSeed of mockUsers) {
      await User.updateOne(
        { _id: userSeed._id },
        { $setOnInsert: userSeed },
        { upsert: true }
      );
    }

    const shopCount = await Shop.countDocuments();
    if (shopCount === 0) {
      const mockShops = [
        {
          _id: "s-freshmart",
          owner_id: "u-grocer",
          name: "FreshMart Organic Grocery",
          category: "grocery",
          description: "Farm-to-table organic produce, fresh dairy, and daily bakery bread items.",
          image: "https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&q=80&w=600",
          rating: 4.8,
          address: "Shop 10, Connaught Place, New Delhi",
          location: {
            type: "Point",
            coordinates: [77.2200, 28.6250] // [longitude, latitude]
          }
        },
        {
          _id: "s-burgerfusion",
          owner_id: "u-chef",
          name: "Burger Fusion",
          category: "food",
          description: "Gourmet, flame-grilled burgers, seasoned fries, and premium craft milkshakes.",
          image: "https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&q=80&w=600",
          rating: 4.9,
          address: "Block E, Connaught Place, New Delhi",
          location: {
            type: "Point",
            coordinates: [77.2100, 28.6400]
          }
        },
        {
          _id: "s-medicare",
          owner_id: "u-pharma",
          name: "Medicare Plus Pharmacy",
          category: "pharmacy",
          description: "Your local pharmacy stocking essential medicines, wellness vitamins, and first aid kits.",
          image: "https://images.unsplash.com/photo-1586015555751-63bb77f4322a?auto=format&fit=crop&q=80&w=600",
          rating: 4.7,
          address: "12, Green Park Main, New Delhi",
          location: {
            type: "Point",
            coordinates: [77.2000, 28.5800]
          }
        },
        {
          _id: "s-sugarbliss",
          owner_id: "u-grocer",
          name: "Sugar Bliss Bakery",
          category: "sweets",
          description: "Fresh daily donuts, artisanal pastries, slice cakes, and customized macarons.",
          image: "https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&q=80&w=600",
          rating: 4.6,
          address: "Sector 9, Rohini, New Delhi",
          location: {
            type: "Point",
            coordinates: [77.1000, 28.7000]
          }
        }
      ];
      await Shop.insertMany(mockShops);

      // Seed Items (INR Prices)
      const mockItems = [
        { _id: "i-avocado", shop_id: "s-freshmart", name: "Organic Hass Avocados", description: "Ripe, creamy, and loaded with healthy nutrients. Pack of 2.", price: 299.00, quantity: 45, image: "https://images.unsplash.com/photo-1523049673857-eb18f1d7b578?auto=format&fit=crop&q=80&w=300" },
        { _id: "i-milk", shop_id: "s-freshmart", name: "Whole Farm Milk 1L", description: "Organic full cream milk pasteurized from pasture-fed cows.", price: 65.00, quantity: 80, image: "https://images.unsplash.com/photo-1550583724-b2692b85b150?auto=format&fit=crop&q=80&w=300" },
        { _id: "i-sourdough", shop_id: "s-freshmart", name: "Artisanal Sourdough Bread", description: "Freshly baked sourdough loaf with a crispy crust and soft airy crumb.", price: 120.00, quantity: 15, image: "https://images.unsplash.com/photo-1549931319-a545dcf3bc73?auto=format&fit=crop&q=80&w=300" },
        { _id: "i-truffleburger", shop_id: "s-burgerfusion", name: "Double Truffle Burger", description: "Two flame-grilled beef patties, white cheddar cheese, and black truffle aioli.", price: 499.00, quantity: 30, image: "https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&q=80&w=300" },
        { _id: "i-cajunfries", shop_id: "s-burgerfusion", name: "Spicy Cajun Fries", description: "Crispy skin-on potato fries tossed in our signature Cajun spice mix.", price: 140.00, quantity: 100, image: "https://images.unsplash.com/photo-1573080496219-bb080dd4f877?auto=format&fit=crop&q=80&w=300" },
        { _id: "i-caramelshake", shop_id: "s-burgerfusion", name: "Salted Caramel Shake", description: "Creamy vanilla bean ice cream blended with homemade salted caramel sauce.", price: 180.00, quantity: 25, image: "https://images.unsplash.com/photo-1579954115545-a95591f28bfc?auto=format&fit=crop&q=80&w=300" },
        { _id: "i-vitaminc", shop_id: "s-medicare", name: "Vitamin C Tablets 90pk", description: "Supports healthy immune function. 1000mg chewable tablets.", price: 550.00, quantity: 50, image: "https://images.unsplash.com/photo-1616679911721-fe6eec18fcd5?auto=format&fit=crop&q=80&w=300" },
        { _id: "i-firstaid", shop_id: "s-medicare", name: "Pocket First Aid Kit", description: "Contains bandages, antiseptic wipes, gauze pads, and medical tape.", price: 350.00, quantity: 12, image: "https://images.unsplash.com/photo-1603398938378-e54eab446dde?auto=format&fit=crop&q=80&w=300" },
        { _id: "i-redvelvet", shop_id: "s-sugarbliss", name: "Red Velvet Cake Slice", description: "Rich layers of cocoa red velvet cake with velvety cream cheese frosting.", price: 199.00, quantity: 20, image: "https://images.unsplash.com/photo-1616031037011-08ad40013136?auto=format&fit=crop&q=80&w=300" },
        { _id: "i-croissant", shop_id: "s-sugarbliss", name: "Almond Butter Croissant", description: "Flaky butter pastry baked with sweet frangipane almond cream.", price: 110.00, quantity: 40, image: "https://images.unsplash.com/photo-1555507036-ab1f4038808a?auto=format&fit=crop&q=80&w=300" }
      ];
      await Item.insertMany(mockItems);

      console.log('Seeding mock data finished successfully.');
    }

    // Ensure all existing mock shops have their location fields updated properly (if seeded already)
    await Shop.updateOne(
      { _id: "s-freshmart", "location.coordinates": { $exists: false } },
      { $set: { address: "Shop 10, Connaught Place, New Delhi", location: { type: "Point", coordinates: [77.2200, 28.6250] } } }
    );
    await Shop.updateOne(
      { _id: "s-burgerfusion", "location.coordinates": { $exists: false } },
      { $set: { address: "Block E, Connaught Place, New Delhi", location: { type: "Point", coordinates: [77.2100, 28.6400] } } }
    );
    await Shop.updateOne(
      { _id: "s-medicare", "location.coordinates": { $exists: false } },
      { $set: { address: "12, Green Park Main, New Delhi", location: { type: "Point", coordinates: [77.2000, 28.5800] } } }
    );
    await Shop.updateOne(
      { _id: "s-sugarbliss", "location.coordinates": { $exists: false } },
      { $set: { address: "Sector 9, Rohini, New Delhi", location: { type: "Point", coordinates: [77.1000, 28.7000] } } }
    );

  } catch (err) {
    console.error('Error seeding database:', err);
  }
}

// REST API - AUTHENTICATION
// Helper to generate a random 6-digit numeric OTP
function generateOTP() {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

// REST API - AUTHENTICATION

// 1. Signup Request
app.post('/api/auth/signup-request', async (req, res) => {
  const { name, email, password, role, phone } = req.body;
  const cleanedEmail = (email || '').trim().toLowerCase();
  const cleanedPhone = (phone || '').trim();

  if (!name || !cleanedEmail || !password || !cleanedPhone) {
    return res.status(400).json({ error: 'Missing required fields' });
  }

  // Validate compliance documents if registering as a delivery rider
  if (role === 'delivery') {
    const { licenseNumber, licensePhoto, vehicleType, rcNumber, rcPhoto, vehicleNumber, vehiclePhoto } = req.body;
    if (!licenseNumber || !licensePhoto || !vehicleType || !vehicleNumber || !vehiclePhoto) {
      return res.status(400).json({ error: 'All rider documents are mandatory (License details, Vehicle type/photo, Plate number)' });
    }
    // Skip RC details only for bicycles
    if (vehicleType !== 'bicycle') {
      if (!rcNumber || !rcPhoto) {
        return res.status(400).json({ error: 'RC number and RC photo are required for motorized vehicles' });
      }
    }
  }

  try {
    const existingEmail = await User.findOne({ email: new RegExp('^' + cleanedEmail + '$', 'i') });
    if (existingEmail) {
      return res.status(409).json({ error: 'Email address already registered' });
    }

    const existingPhone = await User.findOne({ phone: cleanedPhone });
    if (existingPhone) {
      return res.status(409).json({ error: 'Mobile number already registered' });
    }

    /*
    // ==================================================
    // OTP AUTHENTICATION (Commented Out as requested)
    // ==================================================
    const code = generateOTP();
    await Otp.deleteMany({ emailOrPhone: cleanedEmail });
    await Otp.deleteMany({ emailOrPhone: cleanedPhone });

    const emailOtp = new Otp({ emailOrPhone: cleanedEmail, code });
    await emailOtp.save();

    const phoneOtp = new Otp({ emailOrPhone: cleanedPhone, code });
    await phoneOtp.save();

    console.log(`\n==================================================`);
    console.log(`[OTP VERIFICATION] TO: ${cleanedEmail} & ${cleanedPhone}`);
    console.log(`OTP CODE: ${code}`);
    console.log(`==================================================\n`);

    res.json({ requiresOtp: true, email: cleanedEmail, phone: cleanedPhone });
    */

    // Direct Signup (OTP Bypassed)
    const userId = `u-${Date.now()}`;
    const user = new User({
      _id: userId,
      email: cleanedEmail,
      password,
      name: name.trim(),
      role: role || 'customer',
      phone: cleanedPhone,
      status: 'active',
      // Rider documents
      licenseNumber: req.body.licenseNumber || "",
      licensePhoto: req.body.licensePhoto || "",
      vehicleType: req.body.vehicleType || "",
      rcNumber: req.body.rcNumber || "",
      rcPhoto: req.body.rcPhoto || "",
      vehicleNumber: req.body.vehicleNumber || "",
      vehiclePhoto: req.body.vehiclePhoto || ""
    });

    await user.save();
    res.json({
      id: user._id,
      email: user.email,
      name: user.name,
      role: user.role,
      phone: user.phone,
      status: user.status
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 2. Login Request
app.post('/api/auth/login-request', async (req, res) => {
  const { emailOrPhone, password } = req.body;
  const input = (emailOrPhone || '').trim();

  if (!input || !password) {
    return res.status(400).json({ error: 'Missing credentials' });
  }

  try {
    // Find user by email OR phone
    const user = await User.findOne({
      $or: [
        { email: new RegExp('^' + input + '$', 'i') },
        { phone: input }
      ],
      password
    });

    if (!user) {
      return res.status(401).json({ error: 'Invalid email/phone or password' });
    }

    if (user.status !== 'active') {
      return res.status(403).json({ error: 'Account deactivated or suspended' });
    }

    /*
    // ==================================================
    // OTP AUTHENTICATION (Commented Out as requested)
    // ==================================================
    const code = generateOTP();
    await Otp.deleteMany({ emailOrPhone: user.email });
    await Otp.deleteMany({ emailOrPhone: user.phone });

    const emailOtp = new Otp({ emailOrPhone: user.email, code });
    await emailOtp.save();

    const phoneOtp = new Otp({ emailOrPhone: user.phone, code });
    await phoneOtp.save();

    console.log(`\n==================================================`);
    console.log(`[OTP VERIFICATION] TO: ${user.email} & ${user.phone}`);
    console.log(`OTP CODE: ${code}`);
    console.log(`==================================================\n`);

    res.json({ requiresOtp: true, email: user.email, phone: user.phone });
    */

    // Direct Login (OTP Bypassed)
    res.json({
      id: user._id,
      email: user.email,
      name: user.name,
      role: user.role,
      phone: user.phone,
      status: user.status
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 3. Verify OTP and Complete Auth (Commented Out as requested)
app.post('/api/auth/verify-otp', async (req, res) => {
  // OTP Verification Bypassed
  // const { email, phone, code, action, signupData } = req.body;
  // const lookupField = email || phone;
  // if (!lookupField || !code) return res.status(400).json({ error: 'Missing lookup keys or OTP code' });
  res.status(400).json({ error: 'OTP verification is disabled and bypassed.' });
});

// REST API - SHOPS & ITEMS
app.get('/api/shops', async (req, res) => {
  const category = req.query.category || 'all';
  const customerLat = req.query.lat ? parseFloat(req.query.lat) : null;
  const customerLng = req.query.lng ? parseFloat(req.query.lng) : null;

  try {
    let query = {};
    if (category !== 'all') {
      query.category = category;
    }

    if (customerLat !== null && !isNaN(customerLat) && customerLng !== null && !isNaN(customerLng)) {
      query.location = {
        $near: {
          $geometry: {
            type: "Point",
            coordinates: [customerLng, customerLat] // [longitude, latitude]
          },
          $maxDistance: 3000 // 3km in meters
        }
      };
    }

    let shops = await Shop.find(query);

    // If coordinates are provided, calculate and inject distance helper
    if (customerLat !== null && !isNaN(customerLat) && customerLng !== null && !isNaN(customerLng)) {
      function getDistance(lat1, lon1, lat2, lon2) {
        const R = 6371; // km
        const dLat = (lat2 - lat1) * Math.PI / 180;
        const dLon = (lon2 - lon1) * Math.PI / 180;
        const a =
          Math.sin(dLat / 2) * Math.sin(dLat / 2) +
          Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
          Math.sin(dLon / 2) * Math.sin(dLon / 2);
        const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
        return R * c;
      }

      shops = shops.map(shop => {
        const doc = shop.toObject();
        const shopLng = shop.location && shop.location.coordinates ? shop.location.coordinates[0] : 77.2090;
        const shopLat = shop.location && shop.location.coordinates ? shop.location.coordinates[1] : 28.6139;
        doc.distance = getDistance(customerLat, customerLng, shopLat, shopLng);
        return doc;
      });
    }

    res.json(shops);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Categories API
app.get('/api/categories', async (req, res) => {
  try {
    const categories = await Category.find();
    res.json(categories);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/admin/categories', async (req, res) => {
  const userId = req.headers['x-user-id'];
  if (!userId) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  try {
    const admin = await User.findById(userId);
    if (!admin || admin.role !== 'admin') {
      return res.status(403).json({ error: 'Forbidden: Admin access required' });
    }
    const { id, name } = req.body;
    if (!id || !name) {
      return res.status(400).json({ error: 'Category ID and Name are required' });
    }
    const cleanId = id.trim().toLowerCase();
    const existing = await Category.findById(cleanId);
    if (existing) {
      return res.status(409).json({ error: 'Category ID already exists' });
    }
    const cat = new Category({ _id: cleanId, name: name.trim() });
    await cat.save();
    res.status(201).json(cat);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/admin/categories/:categoryId', async (req, res) => {
  const userId = req.headers['x-user-id'];
  if (!userId) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  try {
    const admin = await User.findById(userId);
    if (!admin || admin.role !== 'admin') {
      return res.status(403).json({ error: 'Forbidden: Admin access required' });
    }
    const { categoryId } = req.params;
    await Category.findByIdAndDelete(categoryId);
    res.json({ success: true, message: 'Category deleted successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/shops/:shopId', async (req, res) => {
  const { shopId } = req.params;
  try {
    const shop = await Shop.findById(shopId);
    if (!shop) {
      return res.status(404).json({ error: 'Shop not found' });
    }
    const items = await Item.find({ shop_id: shopId });
    res.json({ shop, items });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/shops', async (req, res) => {
  const userId = req.headers['x-user-id'];
  if (!userId) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const { name, category, description, image, address, latitude, longitude } = req.body;

  try {
    const shop = await Shop.findOne({ owner_id: userId });
    if (!shop) {
      return res.status(403).json({ error: 'Store not found or you are not the owner' });
    }

    shop.name = name;
    shop.category = category;
    shop.description = description;
    shop.image = image;
    if (address !== undefined) {
      shop.address = address;
    }
    if (latitude !== undefined && longitude !== undefined) {
      shop.location = {
        type: 'Point',
        coordinates: [Number(longitude), Number(latitude)] // [longitude, latitude]
      };
    }
    await shop.save();

    res.json({ success: true, message: 'Shop profile updated successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// REST API - ADMIN CONSOLE CONTROLLERS

// Auth middleware function
async function checkAdmin(req, res, next) {
  const userId = req.headers['x-user-id'];
  if (!userId) return res.status(401).json({ error: 'Unauthorized' });
  try {
    const user = await User.findById(userId);
    if (!user || user.role !== 'admin') {
      return res.status(403).json({ error: 'Forbidden: Admin authorization required' });
    }
    req.adminUser = user;
    next();
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

// 1. Get all user profiles
app.get('/api/admin/users', checkAdmin, async (req, res) => {
  try {
    const users = await User.find();
    res.json(users);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 2. Create a user profile
app.post('/api/admin/users', checkAdmin, async (req, res) => {
  const { name, email, password, role, phone } = req.body;
  const cleanedEmail = (email || '').trim().toLowerCase();
  const cleanedPhone = (phone || '').trim();

  if (!name || !cleanedEmail || !password || !cleanedPhone || !role) {
    return res.status(400).json({ error: 'Missing required fields' });
  }

  try {
    const existingEmail = await User.findOne({ email: new RegExp('^' + cleanedEmail + '$', 'i') });
    if (existingEmail) return res.status(409).json({ error: 'Email already registered' });

    const existingPhone = await User.findOne({ phone: cleanedPhone });
    if (existingPhone) return res.status(409).json({ error: 'Mobile number already registered' });

    const userId = `u-${Date.now()}`;
    const user = new User({
      _id: userId,
      email: cleanedEmail,
      password,
      name: name.trim(),
      role,
      phone: cleanedPhone,
      status: 'active',
      // Rider documents if applicable
      licenseNumber: req.body.licenseNumber || "",
      licensePhoto: req.body.licensePhoto || "",
      vehicleType: req.body.vehicleType || "",
      rcNumber: req.body.rcNumber || "",
      rcPhoto: req.body.rcPhoto || "",
      vehicleNumber: req.body.vehicleNumber || "",
      vehiclePhoto: req.body.vehiclePhoto || ""
    });
    await user.save();

    // Auto-create shop for shopkeeper
    if (role === 'shopkeeper') {
      const shopId = `s-${Date.now()}`;
      const shop = new Shop({
        _id: shopId,
        owner_id: userId,
        name: `${user.name}'s Store`,
        category: 'grocery',
        description: 'Store catalog profile.',
        image: 'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&q=80&w=600',
        rating: 5.0,
        address: "Store Address, New Delhi",
        location: {
          type: "Point",
          coordinates: [77.2090, 28.6139]
        }
      });
      await shop.save();
    }

    res.status(201).json(user);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 3. Delete a user profile
app.delete('/api/admin/users/:userId', checkAdmin, async (req, res) => {
  const { userId } = req.params;
  try {
    const user = await User.findById(userId);
    if (!user) return res.status(404).json({ error: 'User not found' });

    // Clean up if shopkeeper
    if (user.role === 'shopkeeper') {
      const shop = await Shop.findOne({ owner_id: userId });
      if (shop) {
        await Item.deleteMany({ shop_id: shop._id });
        await Shop.findByIdAndDelete(shop._id);
      }
    }
    await User.findByIdAndDelete(userId);
    res.json({ success: true, message: 'User profile deleted successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 4. Create a shop manually
app.post('/api/admin/shops', checkAdmin, async (req, res) => {
  const { owner_id, name, category, description, image, address, latitude, longitude } = req.body;
  if (!owner_id || !name || !category) {
    return res.status(400).json({ error: 'Owner ID, Shop Name, and Category are required' });
  }
  try {
    const owner = await User.findById(owner_id);
    if (!owner) return res.status(404).json({ error: 'Owner account not found' });

    const shopId = `s-${Date.now()}`;
    const shop = new Shop({
      _id: shopId,
      owner_id,
      name,
      category,
      description: description || "",
      image: image || "https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&q=80&w=600",
      rating: 5.0,
      address: address || "",
      location: {
        type: 'Point',
        coordinates: [longitude ? Number(longitude) : 77.2090, latitude ? Number(latitude) : 28.6139]
      }
    });
    await shop.save();
    res.status(201).json(shop);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 5. Edit shop details
app.patch('/api/admin/shops/:shopId', checkAdmin, async (req, res) => {
  const { shopId } = req.params;
  const { name, category, description, image, address, latitude, longitude } = req.body;
  try {
    const shop = await Shop.findById(shopId);
    if (!shop) return res.status(404).json({ error: 'Shop not found' });

    if (name !== undefined) shop.name = name;
    if (category !== undefined) shop.category = category;
    if (description !== undefined) shop.description = description;
    if (image !== undefined) shop.image = image;
    if (address !== undefined) shop.address = address;
    if (latitude !== undefined && longitude !== undefined) {
      shop.location = {
        type: 'Point',
        coordinates: [Number(longitude), Number(latitude)]
      };
    }
    await shop.save();
    res.json(shop);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 6. Delete a shop
app.delete('/api/admin/shops/:shopId', checkAdmin, async (req, res) => {
  const { shopId } = req.params;
  try {
    const shop = await Shop.findById(shopId);
    if (!shop) return res.status(404).json({ error: 'Shop not found' });

    await Item.deleteMany({ shop_id: shopId });
    await Shop.findByIdAndDelete(shopId);
    res.json({ success: true, message: 'Shop and catalog deleted successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 7. Add product item to any shop
app.post('/api/admin/items', checkAdmin, async (req, res) => {
  const { shop_id, name, description, price, quantity, image } = req.body;
  if (!shop_id || !name || !price || quantity === undefined) {
    return res.status(400).json({ error: 'Shop ID, Name, Price, and Quantity are required' });
  }
  try {
    const shop = await Shop.findById(shop_id);
    if (!shop) return res.status(404).json({ error: 'Shop not found' });

    const itemId = `i-${Date.now()}`;
    const item = new Item({
      _id: itemId,
      shop_id,
      name,
      description: description || "",
      price: Number(price),
      quantity: Number(quantity),
      image: image || "https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&q=80&w=300"
    });
    await item.save();
    res.status(201).json(item);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 8. Edit product item / manage stock
app.patch('/api/admin/items/:itemId', checkAdmin, async (req, res) => {
  const { itemId } = req.params;
  const { name, description, price, quantity, image } = req.body;
  try {
    const item = await Item.findById(itemId);
    if (!item) return res.status(404).json({ error: 'Product item not found' });

    if (name !== undefined) item.name = name;
    if (description !== undefined) item.description = description;
    if (price !== undefined) item.price = Number(price);
    if (quantity !== undefined) item.quantity = Number(quantity);
    if (image !== undefined) item.image = image;
    await item.save();
    res.json(item);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 9. Delete product item
app.delete('/api/admin/items/:itemId', checkAdmin, async (req, res) => {
  const { itemId } = req.params;
  try {
    const item = await Item.findById(itemId);
    if (!item) return res.status(404).json({ error: 'Product item not found' });

    await Item.findByIdAndDelete(itemId);
    res.json({ success: true, message: 'Product item deleted successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 10. Manual Dispatch Assignment
app.patch('/api/admin/orders/:orderId/assign', checkAdmin, async (req, res) => {
  const { orderId } = req.params;
  const { delivery_boy_id } = req.body;
  if (!delivery_boy_id) {
    return res.status(400).json({ error: 'Delivery rider ID is required' });
  }
  try {
    const order = await Order.findById(orderId);
    if (!order) return res.status(404).json({ error: 'Order not found' });

    const rider = await User.findById(delivery_boy_id);
    if (!rider || rider.role !== 'delivery') {
      return res.status(400).json({ error: 'Selected user is not an active delivery partner' });
    }

    order.delivery_boy_id = rider._id;
    order.delivery_boy_name = rider.name;
    order.status = 'delivering'; // Automatically set to delivering
    await order.save();

    // Trigger SMS notification outbox simulation
    await sendSMS(rider.phone, `[QuickShopp Dispatcher] New manual order assignment! Deliver order #${order._id} from ${order.shop_name} to ${order.address}.`);

    res.json(order);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/items', async (req, res) => {
  const userId = req.headers['x-user-id'];
  if (!userId) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const { id: itemId, name, description, price, quantity, image } = req.body;

  try {
    const shop = await Shop.findOne({ owner_id: userId });
    if (!shop) {
      return res.status(403).json({ error: 'Merchant shop not configured' });
    }

    const shopId = shop._id;

    if (itemId) {
      // Edit item
      const item = await Item.findOne({ _id: itemId, shop_id: shopId });
      if (!item) {
        return res.status(403).json({ error: 'Product not found or unauthorized' });
      }

      item.name = name;
      item.description = description;
      item.price = Number(price);
      item.quantity = Number(quantity);
      item.image = image;
      await item.save();

      res.json({ success: true, id: item._id });
    } else {
      // Add item
      const newItemId = `i-${Date.now()}`;
      const item = new Item({
        _id: newItemId,
        shop_id: shopId,
        name,
        description,
        price: Number(price),
        quantity: Number(quantity),
        image: image || 'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&q=80&w=300'
      });
      await item.save();

      res.json({ success: true, id: item._id });
    }
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/items/:itemId', async (req, res) => {
  const userId = req.headers['x-user-id'];
  if (!userId) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const { itemId } = req.params;

  try {
    const shop = await Shop.findOne({ owner_id: userId });
    if (!shop) {
      return res.status(403).json({ error: 'Merchant shop not configured' });
    }

    const result = await Item.deleteOne({ _id: itemId, shop_id: shop._id });
    if (result.deletedCount === 0) {
      return res.status(403).json({ error: 'Product not found or unauthorized' });
    }

    res.json({ success: true, message: 'Product deleted successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// REST API - ORDERS MANAGEMENT
app.post('/api/orders', async (req, res) => {
  const userId = req.headers['x-user-id'];
  if (!userId) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const { shopId, items: cartItems, address } = req.body;

  if (!shopId || !cartItems || !cartItems.length || !address) {
    return res.status(400).json({ error: 'Missing order details' });
  }

  try {
    const customer = await User.findById(userId);
    if (!customer) {
      return res.status(401).json({ error: 'Invalid customer account' });
    }

    const shop = await Shop.findById(shopId);
    if (!shop) {
      return res.status(404).json({ error: 'Shop not found' });
    }

    const orderId = `ord-${Date.now()}`;
    let subtotal = 0.0;
    const dbItems = [];

    // Check quantities and deduct stock
    for (const cartItem of cartItems) {
      const dbItem = await Item.findOne({ _id: cartItem.itemId, shop_id: shopId });
      if (!dbItem) {
        throw new Error(`Product ${cartItem.itemId} not found in this shop`);
      }

      const qtyOrdered = Number(cartItem.quantity);
      if (dbItem.quantity < qtyOrdered) {
        throw new Error(`Insufficient stock for ${dbItem.name}. Only ${dbItem.quantity} available.`);
      }

      // Perform deduction atomically on this document
      const updateResult = await Item.updateOne(
        { _id: cartItem.itemId, quantity: { $gte: qtyOrdered } },
        { $inc: { quantity: -qtyOrdered } }
      );

      if (updateResult.modifiedCount === 0) {
        throw new Error(`Concurrency stock check failed for ${dbItem.name}. Please try again.`);
      }

      subtotal += dbItem.price * qtyOrdered;
      dbItems.push({
        item_id: cartItem.itemId,
        name: dbItem.name,
        price: dbItem.price,
        quantity: qtyOrdered
      });
    }

    const deliveryFee = 50.00; // ₹50.00 Flat rate delivery fee
    const total = subtotal + deliveryFee;

    // Formatting time
    const formatTime = () => {
      const now = new Date();
      let hours = now.getHours();
      let minutes = now.getMinutes();
      const ampm = hours >= 12 ? 'PM' : 'AM';
      hours = hours % 12;
      hours = hours ? hours : 12;
      minutes = minutes < 10 ? '0' + minutes : minutes;
      return `${hours}:${minutes} ${ampm}, Today`;
    };

    const timestamp = formatTime();

    const order = new Order({
      _id: orderId,
      customer_id: userId,
      customer_name: customer.name,
      shop_id: shopId,
      shop_name: shop.name,
      subtotal,
      delivery_fee: deliveryFee,
      total,
      address,
      status: 'pending',
      timestamp,
      items: dbItems
    });

    await order.save();

    // Trigger SMS to Shopowner
    const shopkeeper = await User.findById(shop.owner_id);
    if (shopkeeper && shopkeeper.phone) {
      await sendSMS(
        shopkeeper.phone,
        `[QuickShopp] New order received! Order ID: ${orderId.toUpperCase()}. Total Amount: ₹${total.toFixed(2)}. Log in to your Shop Console to accept.`
      );
    }

    res.status(201).json({ success: true, orderId });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.get('/api/orders', async (req, res) => {
  const userId = req.headers['x-user-id'];
  if (!userId) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  try {
    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    let orders = [];

    if (user.role === 'customer') {
      orders = await Order.find({ customer_id: userId }).sort({ _id: -1 });
    } else if (user.role === 'shopkeeper') {
      const shop = await Shop.findOne({ owner_id: userId });
      if (shop) {
        orders = await Order.find({ shop_id: shop._id }).sort({ _id: -1 });
      }
    } else if (user.role === 'delivery') {
      const isOnline = req.query.isOnline === 'true';

      // Rider's own orders
      const myOrders = await Order.find({ delivery_boy_id: userId }).sort({ _id: -1 });
      orders = [...myOrders];

      // Unassigned ready orders near you
      if (isOnline) {
        const availableJobs = await Order.find({ status: 'ready', delivery_boy_id: null }).sort({ _id: -1 });
        orders = [...orders, ...availableJobs];
      }
    } else if (user.role === 'admin') {
      orders = await Order.find().sort({ _id: -1 });
    }

    res.json(orders);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.patch('/api/orders/:orderId', async (req, res) => {
  const userId = req.headers['x-user-id'];
  if (!userId) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const { orderId } = req.params;
  const { status: nextStatus } = req.body;

  if (!nextStatus) {
    return res.status(400).json({ error: 'Missing status update' });
  }

  try {
    const order = await Order.findById(orderId);
    if (!order) {
      return res.status(404).json({ error: 'Order not found' });
    }

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    if (user.role === 'shopkeeper') {
      const shop = await Shop.findOne({ owner_id: userId });
      if (!shop || order.shop_id !== shop._id) {
        return res.status(403).json({ error: 'Unauthorized to modify order for this store' });
      }

      if (!['preparing', 'ready'].includes(nextStatus)) {
        return res.status(403).json({ error: 'Invalid status workflow for merchants' });
      }

      order.status = nextStatus;
      await order.save();

      // Trigger SMS notifications for merchants
      const customer = await User.findById(order.customer_id);
      if (customer && customer.phone) {
        if (nextStatus === 'preparing') {
          await sendSMS(
            customer.phone,
            `[QuickShopp] Your order ${orderId.toUpperCase()} from ${order.shop_name} has been accepted and is now PREPARING.`
          );
        } else if (nextStatus === 'ready') {
          await sendSMS(
            customer.phone,
            `[QuickShopp] Your order ${orderId.toUpperCase()} is READY! A courier is being assigned to deliver it to you.`
          );

          // Alert active riders over SMS
          const riders = await User.find({ role: 'delivery', status: 'active' });
          for (const rider of riders) {
            if (rider.phone) {
              await sendSMS(
                rider.phone,
                `[QuickShopp] New Delivery Job! Order ${orderId.toUpperCase()} from ${order.shop_name} is ready for pick-up. Earn ₹50.00 upon delivery. Log in to claim!`
              );
            }
          }
        }
      }
    } else if (user.role === 'delivery') {
      if (nextStatus === 'delivering' && !order.delivery_boy_id) {
        // Accept ready job
        order.status = 'ready';
        order.delivery_boy_id = userId;
        order.delivery_boy_name = user.name;
        await order.save();

        // Alert customer that rider claimed it
        const customer = await User.findById(order.customer_id);
        if (customer && customer.phone) {
          await sendSMS(
            customer.phone,
            `[QuickShopp] Courier rider ${user.name} is arriving at the store to pick up your order ${orderId.toUpperCase()}.`
          );
        }
      } else if (['delivering', 'delivered'].includes(nextStatus) && order.delivery_boy_id === userId) {
        order.status = nextStatus;
        await order.save();

        const customer = await User.findById(order.customer_id);
        if (customer && customer.phone) {
          if (nextStatus === 'delivering') {
            await sendSMS(
              customer.phone,
              `[QuickShopp] Your order ${orderId.toUpperCase()} is OUT FOR DELIVERY! Rider ${user.name} is bringing it to your address.`
            );
          } else if (nextStatus === 'delivered') {
            await sendSMS(
              customer.phone,
              `[QuickShopp] Success! Your order ${orderId.toUpperCase()} has been DELIVERED by ${user.name}. Enjoy your purchase!`
            );
          }
        }
      } else {
        return res.status(403).json({ error: 'Unauthorized to modify delivery details' });
      }
    } else {
      return res.status(403).json({ error: 'Unauthorized status operation' });
    }

    res.json({ success: true, message: 'Order status updated successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// REST API - ADMIN DASHBOARD
app.get('/api/admin/stats', async (req, res) => {
  const userId = req.headers['x-user-id'];
  if (!userId) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  try {
    const admin = await User.findOne({ _id: userId, role: 'admin' });
    if (!admin) {
      return res.status(403).json({ error: 'Forbidden' });
    }

    const totalUsers = await User.countDocuments();
    const totalShops = await Shop.countDocuments();
    const deliveredOrders = await Order.countDocuments({ status: 'delivered' });

    const revenueResult = await Order.aggregate([
      { $group: { _id: null, totalRevenue: { $sum: '$total' } } }
    ]);
    const totalRevenue = revenueResult.length ? revenueResult[0].totalRevenue : 0.0;

    res.json({
      users: totalUsers,
      shops: totalShops,
      orders: deliveredOrders,
      revenue: totalRevenue
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/admin/users', async (req, res) => {
  const userId = req.headers['x-user-id'];
  if (!userId) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  try {
    const admin = await User.findOne({ _id: userId, role: 'admin' });
    if (!admin) {
      return res.status(403).json({ error: 'Forbidden' });
    }

    const rawUsers = await User.find({ role: { $ne: 'admin' } });
    const users = [];

    for (const u of rawUsers) {
      let shopName = '-';
      if (u.role === 'shopkeeper') {
        const shop = await Shop.findOne({ owner_id: u._id });
        shopName = shop ? shop.name : 'No shop configured';
      }
      users.push({
        id: u._id,
        name: u.name,
        email: u.email,
        role: u.role,
        phone: u.phone,
        status: u.status,
        shopName
      });
    }

    res.json(users);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.patch('/api/admin/users/:targetUserId', async (req, res) => {
  const userId = req.headers['x-user-id'];
  if (!userId) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const { targetUserId } = req.params;

  try {
    const admin = await User.findOne({ _id: userId, role: 'admin' });
    if (!admin) {
      return res.status(403).json({ error: 'Forbidden' });
    }

    const targetUser = await User.findById(targetUserId);
    if (!targetUser) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Check if we are updating profile or just toggling status
    if (req.body && Object.keys(req.body).length > 0 && !req.body.statusToggleOnly) {
      const { name, email, phone, role, password, licenseNumber, licensePhoto, vehicleType, rcNumber, rcPhoto, vehicleNumber, vehiclePhoto, status } = req.body;

      if (name !== undefined) targetUser.name = name.trim();
      if (email !== undefined) targetUser.email = email.trim().toLowerCase();
      if (phone !== undefined) targetUser.phone = phone.trim();
      if (role !== undefined) targetUser.role = role;
      if (password !== undefined && password !== '') targetUser.password = password;
      if (status !== undefined) targetUser.status = status;

      // Rider fields
      if (licenseNumber !== undefined) targetUser.licenseNumber = licenseNumber;
      if (licensePhoto !== undefined) targetUser.licensePhoto = licensePhoto;
      if (vehicleType !== undefined) targetUser.vehicleType = vehicleType;
      if (rcNumber !== undefined) targetUser.rcNumber = vehicleType === 'bicycle' ? '' : rcNumber;
      if (rcPhoto !== undefined) targetUser.rcPhoto = vehicleType === 'bicycle' ? '' : rcPhoto;
      if (vehicleNumber !== undefined) targetUser.vehicleNumber = vehicleNumber;
      if (vehiclePhoto !== undefined) targetUser.vehiclePhoto = vehiclePhoto;

      await targetUser.save();
      res.json({ success: true, user: targetUser });
    } else {
      const nextStatus = targetUser.status === 'active' ? 'suspended' : 'active';
      targetUser.status = nextStatus;
      await targetUser.save();
      res.json({ success: true, status: nextStatus });
    }
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// REST API - SMS LOGS (FREE SIMULATION)
app.get('/api/sms-logs', async (req, res) => {
  const { phone } = req.query;
  try {
    let query = {};
    if (phone) {
      // Return logs matching this exact number
      query = { to: phone };
    }
    // Return newest 15 messages
    const logs = await SmsLog.find(query).sort({ timestamp: -1 }).limit(15);
    res.json(logs);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Serve frontend SPA index for any non-API GET requests
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '../frontend/dist/index.html'));
});
