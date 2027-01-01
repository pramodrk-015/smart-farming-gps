// Pre-seeded realistic dataset mirroring backend/seed.js
window.SF_SEED = {
  users: [
    {
      id: 'u-admin', name: 'Agriculture Admin', mobile: '+91 98450 00100',
      email: 'admin@smartfarm.in', password: 'password', role: 'admin',
      village: 'Mandya', district: 'Mandya', state: 'Karnataka', status: 'active',
      latestGps: { latitude: 12.5218, longitude: 76.8951, accuracy: 8, updatedAt: new Date().toISOString() },
    },
    {
      id: 'u-1', name: 'Ramesh Gowda', mobile: '+91 98451 22334',
      email: 'ramesh@smartfarm.in', password: 'password', role: 'farmer',
      village: 'Maddur', district: 'Mandya', state: 'Karnataka', status: 'active',
      latestGps: { latitude: 12.5842, longitude: 77.0439, accuracy: 6, updatedAt: new Date().toISOString() },
    },
    {
      id: 'u-2', name: 'Lakshmi Devi', mobile: '+91 97400 55667',
      email: 'lakshmi@smartfarm.in', password: 'password', role: 'farmer',
      village: 'Srirangapatna', district: 'Mandya', state: 'Karnataka', status: 'active',
      latestGps: { latitude: 12.4216, longitude: 76.6889, accuracy: 8, updatedAt: new Date().toISOString() },
    },
    {
      id: 'u-3', name: 'Suresh Patil', mobile: '+91 99001 77889',
      email: 'suresh@smartfarm.in', password: 'password', role: 'farmer',
      village: 'Hunsur', district: 'Mysuru', state: 'Karnataka', status: 'active',
      latestGps: { latitude: 12.3075, longitude: 76.2901, accuracy: 5, updatedAt: new Date().toISOString() },
    },
  ],
  fields: [
    {
      id: 'f-1', farmer: 'u-1', farmerName: 'Ramesh Gowda', fieldId: 'FLD-MND-101',
      fieldName: 'East Canal Sugarcane Plot', village: 'Maddur', district: 'Mandya',
      areaAcres: 4.5, calculatedAreaAcres: 5.56, soilType: 'Alluvial', cropType: 'Sugarcane',
      waterAvailability: 'Canal Irrigation', latitude: 12.5842, longitude: 77.0439, gpsAccuracyMeters: 5.5,
      boundaryPoints: [
        { lat: 12.5848, lng: 77.0432 }, { lat: 12.5849, lng: 77.0446 },
        { lat: 12.5836, lng: 77.0447 }, { lat: 12.5835, lng: 77.0431 },
      ],
      notes: 'Direct mud-track access from Maddur East Canal Road.',
    },
    {
      id: 'f-2', farmer: 'u-1', farmerName: 'Ramesh Gowda', fieldId: 'FLD-MND-102',
      fieldName: 'North Borewell Paddy Land', village: 'Maddur', district: 'Mandya',
      areaAcres: 3.2, calculatedAreaAcres: 4.02, soilType: 'Clay', cropType: 'Paddy (Rice)',
      waterAvailability: 'Borewell', latitude: 12.5889, longitude: 77.0412, gpsAccuracyMeters: 6.2,
      boundaryPoints: [
        { lat: 12.5895, lng: 77.0406 }, { lat: 12.5894, lng: 77.0419 },
        { lat: 12.5883, lng: 77.0418 }, { lat: 12.5883, lng: 77.0406 },
      ],
      notes: 'Tractor gate located on southern bund near transformer pole.',
    },
    {
      id: 'f-3', farmer: 'u-2', farmerName: 'Lakshmi Devi', fieldId: 'FLD-SRP-201',
      fieldName: 'Kaveri Bank Banana Grove', village: 'Srirangapatna', district: 'Mandya',
      areaAcres: 5.0, calculatedAreaAcres: 6.53, soilType: 'Alluvial', cropType: 'Banana & Coconut',
      waterAvailability: 'River / Stream', latitude: 12.4216, longitude: 76.6889, gpsAccuracyMeters: 4.8,
      boundaryPoints: [
        { lat: 12.4223, lng: 76.6881 }, { lat: 12.4224, lng: 76.6897 },
        { lat: 12.4209, lng: 76.6898 }, { lat: 12.4208, lng: 76.6882 },
      ],
      notes: 'Avoid heavy tractor entry right after irrigation cycle.',
    },
    {
      id: 'f-4', farmer: 'u-2', farmerName: 'Lakshmi Devi', fieldId: 'FLD-SRP-202',
      fieldName: 'South Ridge Ragi Field', village: 'Srirangapatna', district: 'Mandya',
      areaAcres: 2.8, calculatedAreaAcres: 3.71, soilType: 'Red Loamy', cropType: 'Ragi (Finger Millet)',
      waterAvailability: 'Drip Irrigation', latitude: 12.4165, longitude: 76.6951, gpsAccuracyMeters: 7.0,
      boundaryPoints: [
        { lat: 12.4170, lng: 76.6945 }, { lat: 12.4171, lng: 76.6957 },
        { lat: 12.4160, lng: 76.6956 }, { lat: 12.4160, lng: 76.6944 },
      ],
      notes: 'Level ground ideal for rotavator and seed drill.',
    },
    {
      id: 'f-5', farmer: 'u-3', farmerName: 'Suresh Patil', fieldId: 'FLD-HNS-301',
      fieldName: 'West Tank Maize Plot', village: 'Hunsur', district: 'Mysuru',
      areaAcres: 6.4, calculatedAreaAcres: 10.68, soilType: 'Black Cotton', cropType: 'Maize & Pulses',
      waterAvailability: 'Farm Pond', latitude: 12.3075, longitude: 76.2901, gpsAccuracyMeters: 5.1,
      boundaryPoints: [
        { lat: 12.3084, lng: 76.2891 }, { lat: 12.3085, lng: 76.2912 },
        { lat: 12.3067, lng: 76.2911 }, { lat: 12.3066, lng: 76.2890 },
      ],
      notes: 'Large flat parcel ready for deep ploughing before monsoon.',
    },
    {
      id: 'f-6', farmer: 'u-3', farmerName: 'Suresh Patil', fieldId: 'FLD-HNS-302',
      fieldName: 'Hillview Cotton Plot', village: 'Hunsur', district: 'Mysuru',
      areaAcres: 3.7, calculatedAreaAcres: 0, soilType: 'Sandy Loam', cropType: 'Cotton',
      waterAvailability: 'Rain-fed', latitude: 12.3122, longitude: 76.2988, gpsAccuracyMeters: 6.4,
      boundaryPoints: [], notes: 'Entry via red gravel lane beside village dairy booth.',
    },
  ],
  tractors: [
    {
      id: 't-1', owner: 'u-1', tractorNumber: 'KA-11-TR-4421',
      brandModel: 'Mahindra 575 DI XP Plus', horsepower: 47,
      operatorName: 'Mahesh Kumar', operatorPhone: '+91 98455 11022',
      status: 'En Route', assignedFieldId: 'f-1', taskDescription: 'Rotavator tilling & ridge preparation',
      trackingEnabled: true,
      currentLocation: { latitude: 12.5795, longitude: 77.0398, speedKmh: 18, accuracyMeters: 7, updatedAt: new Date().toISOString() },
    },
    {
      id: 't-2', owner: 'u-1', tractorNumber: 'KA-11-TR-5108',
      brandModel: 'John Deere 5050 D', horsepower: 50,
      operatorName: 'Vinay Gowda', operatorPhone: '+91 98455 33044',
      status: 'Available', assignedFieldId: null, taskDescription: '', trackingEnabled: false,
      currentLocation: null,
    },
    {
      id: 't-3', owner: 'u-2', tractorNumber: 'KA-11-TR-6672',
      brandModel: 'Swaraj 744 FE', horsepower: 48,
      operatorName: 'Basavaraj N', operatorPhone: '+91 97411 66778',
      status: 'Assigned', assignedFieldId: 'f-3', taskDescription: 'Mulching & organic manure haulage',
      trackingEnabled: true,
      currentLocation: { latitude: 12.4190, longitude: 76.6845, speedKmh: 12, accuracyMeters: 6, updatedAt: new Date().toISOString() },
    },
    {
      id: 't-4', owner: 'u-3', tractorNumber: 'KA-09-TR-8890',
      brandModel: 'Sonalika DI 750 III', horsepower: 55,
      operatorName: 'Deepak S', operatorPhone: '+91 99022 88991',
      status: 'Working', assignedFieldId: 'f-5', taskDescription: 'Deep ploughing with 9-tyne cultivator',
      trackingEnabled: true,
      currentLocation: { latitude: 12.3076, longitude: 76.2903, speedKmh: 7, accuracyMeters: 5, updatedAt: new Date().toISOString() },
    },
  ],
};
