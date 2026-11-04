const base = process.env.SMOKE_BASE;
const body = JSON.parse(process.env.SMOKE_REQUEST || '{}');
const tokens = [process.env.SMOKE_TOKEN_A, process.env.SMOKE_TOKEN_B];

const responses = await Promise.all(tokens.map(async (token, index) => {
  const response = await fetch(`${base}/booking/hold`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
    body: JSON.stringify({ ...body, maYeuCauTao: `${body.maYeuCauTao}-${index}` }),
  });
  return { status: response.status, result: await response.json() };
}));

const winners = responses.filter((item) => item.status === 201);
const conflicts = responses.filter((item) => item.status === 409);
if (winners.length !== 1 || conflicts.length !== 1) {
  throw new Error(`Expected one hold and one conflict; got ${responses.map((item) => item.status).join(', ')}`);
}
console.log(JSON.stringify({ winnerOrderId: winners[0].result.maDon, winnerIndex: responses.findIndex((item) => item.status === 201), statuses: responses.map((item) => item.status) }));
