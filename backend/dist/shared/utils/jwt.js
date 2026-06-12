"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.generateAccessToken = generateAccessToken;
exports.generateRefreshToken = generateRefreshToken;
exports.verifyRefreshToken = verifyRefreshToken;
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const env_1 = require("../../config/env");
function generateAccessToken(userId) {
    const options = {
        expiresIn: env_1.env.JWT_EXPIRES_IN,
    };
    return jsonwebtoken_1.default.sign({
        sub: userId,
    }, env_1.env.JWT_SECRET, options);
}
function generateRefreshToken(userId) {
    const options = {
        expiresIn: env_1.env.REFRESH_TOKEN_EXPIRES_IN,
    };
    return jsonwebtoken_1.default.sign({
        sub: userId,
    }, env_1.env.REFRESH_TOKEN_SECRET, options);
}
function verifyRefreshToken(token) {
    return jsonwebtoken_1.default.verify(token, env_1.env.REFRESH_TOKEN_SECRET);
}
//# sourceMappingURL=jwt.js.map