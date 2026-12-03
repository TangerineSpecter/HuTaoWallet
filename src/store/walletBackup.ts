import Ajv from "ajv";
import addFormats from "ajv-formats";
import { backupFileSchema } from "../../server/src/walletSchemas";

const validator = new Ajv();
addFormats(validator);
export const validateBackupFile = validator.compile(backupFileSchema);
