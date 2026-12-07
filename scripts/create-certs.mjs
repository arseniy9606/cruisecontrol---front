import { execFileSync } from "node:child_process";
import { randomUUID, X509Certificate } from "node:crypto";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { isIP } from "node:net";
import { resolve } from "node:path";

const ip = process.argv[2];
if (isIP(ip ?? "") !== 4) {
  console.error("Укажите IPv4 ноутбука: npm run certs -- 192.168.1.10");
  process.exit(1);
}

const certs = resolve("certs");
mkdirSync(certs, { recursive: true, mode: 0o700 });
const rootKey = resolve(certs, "local-ca.key");
const rootCert = resolve(certs, "local-ca.crt");
if (existsSync(rootKey) !== existsSync(rootCert)) {
  throw new Error("Для локального центра сертификации нужны оба файла: local-ca.key и local-ca.crt.");
}

const temp = mkdtempSync(resolve(certs, ".generate-"));
const openssl = (...args) => execFileSync("openssl", args, { cwd: temp });
try {
  if (!existsSync(rootKey)) {
    writeFileSync(resolve(temp, "ca.cnf"), `[req]
distinguished_name = name
x509_extensions = ca
prompt = no
[name]
CN = CruiseControl Local CA
[ca]
basicConstraints = critical,CA:TRUE,pathlen:0
keyUsage = critical,keyCertSign,cRLSign
subjectKeyIdentifier = hash
`);
    openssl("req", "-x509", "-nodes", "-newkey", "rsa:2048", "-sha256", "-days", "365",
      "-config", "ca.cnf", "-keyout", "local-ca.key", "-out", "local-ca.crt");
    chmodSync(resolve(temp, "local-ca.key"), 0o600);
    renameSync(resolve(temp, "local-ca.key"), rootKey);
    renameSync(resolve(temp, "local-ca.crt"), rootCert);
  }

  writeFileSync(resolve(temp, "lan.cnf"), `basicConstraints = critical,CA:FALSE
keyUsage = critical,digitalSignature,keyEncipherment
extendedKeyUsage = serverAuth
subjectAltName = DNS:localhost,IP:127.0.0.1,IP:${ip}
`);
  openssl("req", "-new", "-nodes", "-newkey", "rsa:2048", "-subj", `/CN=${ip}`,
    "-keyout", "lan.key", "-out", "lan.csr");
  openssl("x509", "-req", "-in", "lan.csr", "-sha256", "-days", "90",
    "-CA", rootCert, "-CAkey", rootKey, "-CAserial", "local-ca.srl", "-CAcreateserial",
    "-extfile", "lan.cnf", "-out", "lan.crt");
  chmodSync(resolve(temp, "lan.key"), 0o600);
  renameSync(resolve(temp, "lan.key"), resolve(certs, "lan.key"));
  renameSync(resolve(temp, "lan.crt"), resolve(certs, "lan.crt"));
} finally {
  rmSync(temp, { recursive: true, force: true });
}

chmodSync(rootKey, 0o600);
const certificate = new X509Certificate(readFileSync(rootCert));
writeFileSync(resolve(certs, "cruisecontrol.mobileconfig"), `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>PayloadType</key><string>Configuration</string>
  <key>PayloadVersion</key><integer>1</integer>
  <key>PayloadIdentifier</key><string>local.cruisecontrol.ca</string>
  <key>PayloadUUID</key><string>${randomUUID()}</string>
  <key>PayloadDisplayName</key><string>CruiseControl Local CA</string>
  <key>PayloadContent</key>
  <array>
    <dict>
      <key>PayloadType</key><string>com.apple.security.root</string>
      <key>PayloadVersion</key><integer>1</integer>
      <key>PayloadIdentifier</key><string>local.cruisecontrol.ca.certificate</string>
      <key>PayloadUUID</key><string>${randomUUID()}</string>
      <key>PayloadDisplayName</key><string>CruiseControl Local CA</string>
      <key>PayloadContent</key><data>${certificate.raw.toString("base64")}</data>
    </dict>
  </array>
</dict>
</plist>
`);

console.log(`https://${ip}:3000`);
