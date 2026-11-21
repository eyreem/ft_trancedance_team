import { Injectable, Module } from "@nestjs/common";
import { Subject } from "rxjs";

type CampusChange =
  | {
      kind: "booking.created" | "booking.cancelled";
      bookingId: string;
      roomId: string;
    }
  | { kind: "room.changed"; roomId: string };

@Injectable()
export class CampusChanges {
  private readonly subject = new Subject<CampusChange>();
  readonly changes = this.subject.asObservable();

  publish(change: CampusChange) {
    this.subject.next(change);
  }
}

@Module({ providers: [CampusChanges], exports: [CampusChanges] })
export class CampusChangesModule {}
