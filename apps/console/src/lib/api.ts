import { ApiError, makeClient, type Schemas, unwrap } from "@spark/api";

export const api = makeClient();
export { ApiError, unwrap };
export type Trip = Schemas["TripOut"];
export type TripPage = Schemas["TripPage"];
export type Position = Schemas["PositionOut"];
export type PathPoint = Schemas["PathPointOut"];
export type Progress = Schemas["ProgressOut"];
export type Halt = Schemas["HaltOut"];
export type Me = Schemas["MeOut"];
export type DriverSession = Schemas["DriverSessionOut"];
export type Tenant = Schemas["TenantOut"];
export type ApiKeyInfo = Schemas["ApiKeyInfo"];
export type NewApiKey = Schemas["ApiKeyOut"];
export type ConsoleUser = Schemas["ConsoleUserOut"];
export type AuditRow = Schemas["AuditOut"];
export type Release = Schemas["ReleaseOut"];
export type Driver = Schemas["DriverOut"];
export type DriverInvited = Schemas["DriverInvited"];
export type Invite = Schemas["InviteOut"];
export type NearbyItem = Schemas["NearbyItem"];
export type Transporter = Schemas["TransporterOut"];
export type TransporterMe = Schemas["TransporterMe"];

export const isStatus = (e: unknown, status: number) => e instanceof ApiError && e.status === status;
