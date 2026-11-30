import { getAI, getGenerativeModel, GoogleAIBackend } from "firebase/ai";
import app from "./firebase";

export const aiLogic = app ? getAI(app, { backend: new GoogleAIBackend() }) : null;
export { getGenerativeModel };
