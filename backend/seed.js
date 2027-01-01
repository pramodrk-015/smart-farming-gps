require('dotenv').config();
const connectDB = require('./config/db');
const User = require('./models/User');
const Field = require('./models/Field');
const Tractor = require('./models/Tractor');
const { calculatePolygonAreaAcres } = require('./utils/geo');

async function seed() {
  await connectDB();

  console.log('Clearing existing collections...');
  await Promise.all([User.deleteMany({}), Field.deleteMany({}), Tractor.deleteMany({})]);

  const admin = await User.create({
    name: 'Agriculture Admin',
    mobile: '+91 98450 00100',
    email: 'admin@smartfarm.in',
    password: 'password',
    role: 'admin',
    village: 'Mandya',
    district: 'Mandya',
    state: 'Karnataka',
  });

  const farmer1 = await User.create({
    name: 'Ramesh Gowda',
    mobile: '+91 98451 22334',
    email: 'ramesh@smartfarm.in',
    password: 'password',
    role: 'farmer',
    village: 'Maddur',
    district: 'Mandya',
    state: 'Karnataka',
    latestGps: { latitude: 12.5842, longitude: 77.0439, accuracy: 6, updatedAt: new Date() },
  });

  const farmer2 = await User.create({
    name: 'Lakshmi Devi',
    mobile: '+91 97400 55667',
    email: 'lakshmi@smartfarm.in',
    password: 'password',
    role: 'farmer',
    village: 'Srirangapatna',
    district: 'Mandya',
    state: 'Karnataka',
    latestGps: { latitude: 12.4216, longitude: 76.6889, accuracy: 8, updatedAt: new Date() },
  });

  const farmer3 = await User.create({
    name: 'Suresh Patil',
    mobile: '+91 99001 77889',
    email: 'suresh@smartfarm.in',
    password: 'password',
    role: 'farmer',
    village: 'Hunsur',
    district: 'Mysuru',
    state: 'Karnataka',
    latestGps: { latitude: 12.3075, longitude: 76.2901, accuracy: 5, updatedAt: new Date() },
  });

  const fieldDefs = [
    {
      farmer: farmer1._id,
      farmerName: farmer1.name,
      fieldId: 'FLD-MND-101',
      fieldName: 'East Canal Sugarcane Plot',
      village: 'Maddur',
      district: 'Mandya',
      areaAcres: 4.5,
      soilType: 'Alluvial',
      cropType: 'Sugarcane',
      waterAvailability: 'Canal Irrigation',
      latitude: 12.5842,
      longitude: 77.0439,
      gpsAccuracyMeters: 5.5,
      boundaryPoints: [
        { lat: 12.5848, lng: 77.0432 },
        { lat: 12.5849, lng: 77.0446 },
        { lat: 12.5836, lng: 77.0447 },
        { lat: 12.5835, lng: 77.0431 },
      ],
      notes: 'Direct mud-track access from Maddur East Canal Road.',
    },
    {
      farmer: farmer1._id,
      farmerName: farmer1.name,
      fieldId: 'FLD-MND-102',
      fieldName: 'North Borewell Paddy Land',
      village: 'Maddur',
      district: 'Mandya',
      areaAcres: 3.2,
      soilType: 'Clay',
      cropType: 'Paddy (Rice)',
      waterAvailability: 'Borewell',
      latitude: 12.5889,
      longitude: 77.0412,
      gpsAccuracyMeters: 6.2,
      boundaryPoints: [
        { lat: 12.5895, lng: 77.0406 },
        { lat: 12.5894, lng: 77.0419 },
        { lat: 12.5883, lng: 77.0418 },
        { lat: 12.5883, lng: 77.0406 },
      ],
      notes: 'Tractor gate located on southern bund near transformer pole.',
    },
    {
      farmer: farmer2._id,
      farmerName: farmer2.name,
      fieldId: 'FLD-SRP-201',
      fieldName: 'Kaveri Bank Banana Grove',
      village: 'Srirangapatna',
      district: 'Mandya',
      areaAcres: 5.0,
      soilType: 'Alluvial',
      cropType: 'Banana & Coconut',
      waterAvailability: 'River / Stream',
      latitude: 12.4216,
      longitude: 76.6889,
      gpsAccuracyMeters: 4.8,
      boundaryPoints: [
        { lat: 12.4223, lng: 76.6881 },
        { lat: 12.4224, lng: 76.6897 },
        { lat: 12.4209, lng: 76.6898 },
        { lat: 12.4208, lng: 76.6882 },
      ],
      notes: 'Avoid heavy tractor entry right after irrigation cycle.',
    },
    {
      farmer: farmer2._id,
      farmerName: farmer2.name,
      fieldId: 'FLD-SRP-202',
      fieldName: 'South Ridge Ragi Field',
      village: 'Srirangapatna',
      district: 'Mandya',
      areaAcres: 2.8,
      soilType: 'Red Loamy',
      cropType: 'Ragi (Finger Millet)',
      waterAvailability: 'Drip Irrigation',
      latitude: 12.4165,
      longitude: 76.6951,
      gpsAccuracyMeters: 7.0,
      boundaryPoints: [
        { lat: 12.4170, lng: 76.6945 },
        { lat: 12.4171, lng: 76.6957 },
        { lat: 12.4160, lng: 76.6956 },
        { lat: 12.4160, lng: 76.6944 },
      ],
      notes: 'Level ground ideal for rotavator and seed drill.',
    },
    {
      farmer: farmer3._id,
      farmerName: farmer3.name,
      fieldId: 'FLD-HNS-301',
      fieldName: 'West Tank Maize Plot',
      village: 'Hunsur',
      district: 'Mysuru',
      areaAcres: 6.4,
      soilType: 'Black Cotton',
      cropType: 'Maize & Pulses',
      waterAvailability: 'Farm Pond',
      latitude: 12.3075,
      longitude: 76.2901,
      gpsAccuracyMeters: 5.1,
      boundaryPoints: [
        { lat: 12.3084, lng: 76.2891 },
        { lat: 12.3085, lng: 76.2912 },
        { lat: 12.3067, lng: 76.2911 },
        { lat: 12.3066, lng: 76.2890 },
      ],
      notes: 'Large flat parcel ready for deep ploughing before monsoon.',
    },
    {
      farmer: farmer3._id,
      farmerName: farmer3.name,
      fieldId: 'FLD-HNS-302',
      fieldName: 'Hillview Tobacco & Cotton Plot',
      village: 'Hunsur',
      district: 'Mysuru',
      areaAcres: 3.7,
      soilType: 'Sandy Loam',
      cropType: 'Cotton',
      waterAvailability: 'Rain-fed',
      latitude: 12.3122,
      longitude: 76.2988,
      gpsAccuracyMeters: 6.4,
      boundaryPoints: [],
      notes: 'Entry via red gravel lane beside village dairy booth.',
    },
  ];

  const createdFields = [];
  for (const def of fieldDefs) {
    def.calculatedAreaAcres = def.boundaryPoints.length >= 3 ? calculatePolygonAreaAcres(def.boundaryPoints) : 0;
    createdFields.push(await Field.create(def));
  }

  await Tractor.create([
    {
      owner: farmer1._id,
      tractorNumber: 'KA-11-TR-4421',
      brandModel: 'Mahindra 575 DI XP Plus',
      horsepower: 47,
      operatorName: 'Mahesh Kumar',
      operatorPhone: '+91 98455 11022',
      status: 'En Route',
      assignedFarmer: farmer1._id,
      assignedField: createdFields[0]._id,
      taskDescription: 'Rotavator tilling & ridge preparation',
      trackingEnabled: true,
      currentLocation: { latitude: 12.5795, longitude: 77.0398, speedKmh: 18, accuracyMeters: 7, updatedAt: new Date() },
    },
    {
      owner: farmer1._id,
      tractorNumber: 'KA-11-TR-5108',
      brandModel: 'John Deere 5050 D',
      horsepower: 50,
      operatorName: 'Vinay Gowda',
      operatorPhone: '+91 98455 33044',
      status: 'Available',
      trackingEnabled: false,
    },
    {
      owner: farmer2._id,
      tractorNumber: 'KA-11-TR-6672',
      brandModel: 'Swaraj 744 FE',
      horsepower: 48,
      operatorName: 'Basavaraj N',
      operatorPhone: '+91 97411 66778',
      status: 'Assigned',
      assignedFarmer: farmer2._id,
      assignedField: createdFields[2]._id,
      taskDescription: 'Mulching & organic manure haulage',
      trackingEnabled: true,
      currentLocation: { latitude: 12.4190, longitude: 76.6845, speedKmh: 12, accuracyMeters: 6, updatedAt: new Date() },
    },
    {
      owner: farmer3._id,
      tractorNumber: 'KA-09-TR-8890',
      brandModel: 'Sonalika DI 750 III',
      horsepower: 55,
      operatorName: 'Deepak S',
      operatorPhone: '+91 99022 88991',
      status: 'Working',
      assignedFarmer: farmer3._id,
      assignedField: createdFields[4]._id,
      taskDescription: 'Deep ploughing with 9-tyne cultivator',
      trackingEnabled: true,
      currentLocation: { latitude: 12.3076, longitude: 76.2903, speedKmh: 7, accuracyMeters: 5, updatedAt: new Date() },
    },
  ]);

  console.log('Seed completed!');
  console.log('  Admin  : admin@smartfarm.in   / password');
  console.log('  Farmer : ramesh@smartfarm.in  / password');
  console.log('  Farmer : lakshmi@smartfarm.in / password');
  console.log('  Farmer : suresh@smartfarm.in  / password');
  process.exit(0);
}

seed().catch((err) => {
  console.error('Seed error:', err);
  process.exit(1);
});
