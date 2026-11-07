import type { CourtPrices } from './types'

const money = new Intl.NumberFormat('vi-VN', {
  style: 'currency',
  currency: 'VND',
  maximumFractionDigits: 2,
})

function formatPrice(value: string | null) {
  return value === null ? '—' : money.format(Number(value))
}

export function PriceTable({ prices }: { prices: CourtPrices }) {
  if (prices.periods.length === 0)
    return (
      <div className="request-state">
        <p>Chưa có bảng giá cho ngày đã chọn.</p>
      </div>
    )

  return (
    <>
      <div
        className="table-scroll"
        role="region"
        aria-label="Bảng giá sân"
        tabIndex={0}
      >
        <table className="price-table">
          <caption className="sr-only">
            Giá thuê sân theo khoảng giờ vào ngày {prices.date}
          </caption>
          <thead>
            <tr>
              <th scope="col">Khoảng giờ</th>
              <th scope="col">Giá / giờ</th>
              <th scope="col">Giá / {prices.blockMinutes} phút</th>
              <th scope="col">Áp dụng</th>
            </tr>
          </thead>
          <tbody>
            {prices.periods.map((period) => (
              <tr
                key={`${period.from}-${period.to}`}
                className={period.source === 'date' ? 'special-price' : ''}
              >
                <th scope="row">
                  {period.from}
                  <span className="time-divider">–</span>
                  {period.to}
                </th>
                <td>{formatPrice(period.hourlyRate)}</td>
                <td>{formatPrice(period.blockPrice)}</td>
                <td>
                  <span className={`price-source source-${period.source}`}>
                    {period.source === 'date'
                      ? 'Giá ngày cụ thể'
                      : period.source === 'missing'
                        ? 'Chưa có bảng giá'
                        : 'Giá theo thứ'}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="table-note">
        Giá mỗi {prices.blockMinutes} phút là giá cho một block, không phải tổng
        tiền của cả khoảng giờ trong dòng.
      </p>
    </>
  )
}
