import { Module } from "@nestjs/common";
import { CampusChangesModule } from "../shared/events/campus-changes.js";
import { AuthModule } from "../auth/auth.module.js";
import { RealtimeGateway } from "./realtime.gateway.js";

@Module({
  imports: [AuthModule, CampusChangesModule],
  providers: [RealtimeGateway],
  exports: [RealtimeGateway],
})
export class RealtimeModule {}
