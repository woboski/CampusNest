function getMonthName(n) {
  const months = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
  ];
  if (!Number.isInteger(n) || n < 1 || n > 12) return "Invalid Month";
  return months[n - 1];
}

module.exports = getMonthName;