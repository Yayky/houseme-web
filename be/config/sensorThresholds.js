// Limits for the admin sensor warnings. Change the numbers here; nothing else
// needs to change. Keys are the sensor_type values of the Sensors table.
//
//   valid:    the range the sensor can physically report. Outside it the value is
//             treated as a probable sensor fault, not as a real condition.
//   warning:  outside this range -> "Warning".
//   critical: outside this range -> "Critical" (checked before warning).
//   low/high: short English description used in the warning.
// A missing min or max means "no limit on that side".

const SENSOR_RULES = {
  Temperature: {
    label: 'Temperature',
    unit: ' °C',
    valid: { min: -40, max: 85 },
    warning: { min: 16, max: 28 },
    critical: { min: 10, max: 35 },
    low: 'Room is too cold',
    high: 'Room is too hot',
  },
  Humidity: {
    label: 'Humidity',
    unit: ' %',
    valid: { min: 0, max: 100 },
    warning: { min: 25, max: 61 },
    critical: { max: 80 },
    low: 'Air is very dry',
    high: 'Air is damp: risk of mould',
  },
  Pressure: {
    label: 'Air pressure',
    unit: ' hPa',
    valid: { min: 870, max: 1085 },
  },
  Floor_Temperature: {
    label: 'Floor temperature',
    unit: ' °C',
    valid: { min: -40, max: 85 },
    warning: { min: 15, max: 29 },
    critical: { min: 5, max: 35 },
    low: 'Floor is cold: risk of condensation',
    high: 'Floor is too warm',
  },
  Outdoor_Temperature: {
    label: 'Outdoor temperature',
    unit: ' °C',
    valid: { min: -40, max: 85 },
    warning: { min: 0, max: 30 },
    critical: { min: -10, max: 35 },
    low: 'Frost outside: risk of ice at the entrance',
    high: 'Very hot outside',
  },
  Outdoor_Humidity: {
    label: 'Outdoor humidity',
    unit: ' %',
    valid: { min: 0, max: 100 },
  },
  Outdoor_Pressure: {
    label: 'Outdoor air pressure',
    unit: ' hPa',
    valid: { min: 870, max: 1085 },
  },
  Water_Level: {
    label: 'Water level',
    unit: '',
    valid: { min: 0 },
    critical: { max: 0 },
    high: 'Water detected: possible leak',
  },
  Lighting_Level: {
    label: 'Lighting level',
    unit: ' %',
    valid: { min: 0, max: 100 },
  },
  Red_LED: { label: 'Red LED', boolean: true, valid: { min: 0, max: 1 } },
  Green_LED: { label: 'Green LED', boolean: true, valid: { min: 0, max: 1 } },
  Buzzer: { label: 'Buzzer', boolean: true, valid: { min: 0, max: 1 } },
  Solar_Voltage: {
    label: 'Solar voltage',
    unit: ' V',
    valid: { min: 0, max: 25 },
  },
};

module.exports = { SENSOR_RULES };
