package vn.futurix.gold.features.auth.dtos;

import java.util.UUID;

/** Thông tin tài khoản trả cho client: id là uuid, không đưa id nội bộ ra ngoài. */
public record AccountInfo(
        UUID id,
        String username,
        String fullName,
        String email,
        String phone
) {
}
