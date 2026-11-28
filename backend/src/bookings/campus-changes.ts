import { Injectable, Module } from "@nestjs/common";
import { Clock } from "./clock.service.js";
import { Subject } from "rxjs";

export type CampusChange =
  | {
      kind: "booking.created" | "booking.cancelled" | "booking.updated";
      bookingId: string;
      roomId: string;
      userId?: string | null;
    }
  | { kind: "room.changed"; roomId: string }
  | { kind: "notifications.changed" | "account.changed"; userId: string };

@Injectable()
export class CampusChanges {
  private readonly subject = new Subject<CampusChange>();
  readonly changes = this.subject.asObservable();

  publish(change: CampusChange) {
    this.subject.next(change);
  }
}

@Module({ providers: [CampusChanges, Clock], exports: [CampusChanges, Clock] })
export class CampusChangesModule {}
