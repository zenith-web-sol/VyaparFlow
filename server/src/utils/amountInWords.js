// 11805000 paise -> "One Lakh Eighteen Thousand Rupees and Fifty Paise Only"
// Uses the Indian grouping (thousand, lakh, crore), as printed on Indian invoices.

const ONES = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

const below100 = (n) => (n < 20 ? ONES[n] : `${TENS[Math.floor(n / 10)]}${n % 10 ? ` ${ONES[n % 10]}` : ''}`);
const below1000 = (n) => {
  const hundreds = Math.floor(n / 100);
  const rest = n % 100;
  return [hundreds ? `${ONES[hundreds]} Hundred` : '', rest ? below100(rest) : ''].filter(Boolean).join(' ');
};

function wholeNumberInWords(n) {
  if (n === 0) return 'Zero';
  const parts = [];
  let rest = n;
  // Crores can repeat for very large numbers ("Ten Thousand Crore"), so split them off first.
  const crore = Math.floor(rest / 10_000_000);
  rest %= 10_000_000;
  if (crore) parts.push(`${crore >= 100 ? wholeNumberInWords(crore) : below100(crore)} Crore`);
  const lakh = Math.floor(rest / 100_000);
  rest %= 100_000;
  if (lakh) parts.push(`${below100(lakh)} Lakh`);
  const thousand = Math.floor(rest / 1000);
  rest %= 1000;
  if (thousand) parts.push(`${below100(thousand)} Thousand`);
  if (rest) parts.push(below1000(rest));
  return parts.join(' ');
}

export function amountInWords(paise) {
  const rupees = Math.floor(paise / 100);
  const rest = paise % 100;
  const rupeeText = `${wholeNumberInWords(rupees)} ${rupees === 1 ? 'Rupee' : 'Rupees'}`;
  if (rest === 0) return `${rupeeText} Only`;
  const paiseText = `${below100(rest)} Paise`;
  return rupees === 0 ? `${paiseText} Only` : `${rupeeText} and ${paiseText} Only`;
}
