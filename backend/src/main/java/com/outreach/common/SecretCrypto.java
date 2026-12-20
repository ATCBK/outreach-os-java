package com.outreach.common;

import javax.crypto.Cipher;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import java.io.File;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.Base64;

/**
 * AES-GCM encryption for secrets stored in app_settings (SMTP password / AI api key).
 * Ciphertext prefix: "enc:v1:" (same namespace as the Python Fernet rows, but a
 * different cipher — legacy Python ciphertexts are not decrypted by this app).
 * Key order: outreach.secret-key property -> file data/.secret_key (auto-generated).
 */
public class SecretCrypto {
    public static final String PREFIX = "enc:v1:";
    private static final SecureRandom RANDOM = new SecureRandom();
    private final byte[] key;

    public SecretCrypto(String configuredKey, String dataDir) {
        this.key = deriveKey(configuredKey, dataDir);
    }

    private static byte[] deriveKey(String configuredKey, String dataDir) {
        String raw = configuredKey == null ? "" : configuredKey.trim();
        File keyFile = new File(dataDir == null ? "./data" : dataDir, ".secret_key");
        if (raw.isEmpty()) {
            try {
                if (keyFile.isFile()) {
                    raw = new String(Files.readAllBytes(keyFile.toPath()), StandardCharsets.UTF_8).trim();
                }
                if (raw.isEmpty()) {
                    byte[] generated = new byte[32];
                    RANDOM.nextBytes(generated);
                    raw = Base64.getEncoder().encodeToString(generated);
                    File parent = keyFile.getParentFile();
                    if (parent != null) parent.mkdirs();
                    Files.write(keyFile.toPath(), raw.getBytes(StandardCharsets.UTF_8));
                }
            } catch (Exception e) {
                raw = "outreach-fallback-secret-key";
            }
        }
        try {
            MessageDigest sha = MessageDigest.getInstance("SHA-256");
            return sha.digest(raw.getBytes(StandardCharsets.UTF_8));
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }

    public boolean isEncrypted(String value) {
        return value != null && value.startsWith(PREFIX);
    }

    public String encrypt(String plaintext) {
        if (plaintext == null || plaintext.isEmpty() || isEncrypted(plaintext)) return plaintext;
        try {
            byte[] iv = new byte[12];
            RANDOM.nextBytes(iv);
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.ENCRYPT_MODE, new SecretKeySpec(key, "AES"), new GCMParameterSpec(128, iv));
            byte[] ct = cipher.doFinal(plaintext.getBytes(StandardCharsets.UTF_8));
            byte[] combined = new byte[iv.length + ct.length];
            System.arraycopy(iv, 0, combined, 0, iv.length);
            System.arraycopy(ct, 0, combined, iv.length, ct.length);
            return PREFIX + Base64.getEncoder().encodeToString(combined);
        } catch (Exception e) {
            return plaintext;
        }
    }

    public String decrypt(String value) {
        if (value == null || value.isEmpty()) return "";
        if (!isEncrypted(value)) return value;
        try {
            byte[] combined = Base64.getDecoder().decode(value.substring(PREFIX.length()));
            byte[] iv = new byte[12];
            System.arraycopy(combined, 0, iv, 0, 12);
            byte[] ct = new byte[combined.length - 12];
            System.arraycopy(combined, 12, ct, 0, ct.length);
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.DECRYPT_MODE, new SecretKeySpec(key, "AES"), new GCMParameterSpec(128, iv));
            return new String(cipher.doFinal(ct), StandardCharsets.UTF_8);
        } catch (Exception e) {
            return "";
        }
    }

    public String mask(String value) {
        if (value == null || value.isEmpty()) return "";
        if (value.length() <= 6) return "••••••";
        return "••••" + value.substring(value.length() - 2);
    }
}
