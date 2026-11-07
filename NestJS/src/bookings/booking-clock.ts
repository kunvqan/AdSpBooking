import { Injectable } from '@nestjs/common';

@Injectable()
export class BookingClock {
  now(): Date {
    // Match MySQL DATETIME(0); refreshing a receipt never extends this deadline.
    return new Date(Math.floor(Date.now() / 1000) * 1000);
  }
}
