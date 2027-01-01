export function validMark(body) {
  const fraction = value => Number.isFinite(value) && value >= 0 && value <= 1;
  return body && Object.keys(body).length === 3 && fraction(body.x) && fraction(body.y)
    && typeof body.color === 'string' && /^#[0-9a-f]{6}$/i.test(body.color);
}
