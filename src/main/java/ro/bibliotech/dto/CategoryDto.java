package ro.bibliotech.dto;

import ro.bibliotech.entity.Category;

import java.util.UUID;

public record CategoryDto(Long id, String name, String description, UUID bannerImageId, long bookCount) {

    public static CategoryDto from(Category c, long bookCount) {
        return new CategoryDto(c.getId(), c.getName(), c.getDescription(),
                c.getBannerImage() == null ? null : c.getBannerImage().getId(), bookCount);
    }
}
