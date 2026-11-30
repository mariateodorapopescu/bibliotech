package ro.bibliotech.service;

import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import ro.bibliotech.dto.CategoryDto;
import ro.bibliotech.dto.CategoryRequest;
import org.springframework.web.multipart.MultipartFile;
import ro.bibliotech.entity.Category;
import ro.bibliotech.entity.FileKind;
import ro.bibliotech.entity.StoredFile;
import ro.bibliotech.repository.BookRepository;
import ro.bibliotech.repository.CategoryRepository;

import java.util.List;

@Service
@RequiredArgsConstructor
public class CategoryService {

    private final CategoryRepository categories;
    private final BookRepository books;
    private final FileService fileService;

    @Transactional(readOnly = true)
    public List<CategoryDto> list() {
        return categories.findAll(Sort.by("name")).stream().map(this::dto).toList();
    }

    @Transactional(readOnly = true)
    public CategoryDto get(Long id) {
        return dto(find(id));
    }

    @Transactional
    public CategoryDto create(CategoryRequest req) {
        String name = req.name().trim();
        if (categories.existsByName(name)) {
            throw ApiException.conflict("Există deja o categorie cu acest nume.");
        }
        Category c = new Category();
        c.setName(name);
        c.setDescription(blankToNull(req.description()));
        return dto(categories.save(c));
    }

    @Transactional
    public CategoryDto update(Long id, CategoryRequest req) {
        Category c = find(id);
        String name = req.name().trim();
        if (!name.equalsIgnoreCase(c.getName()) && categories.existsByName(name)) {
            throw ApiException.conflict("Există deja o categorie cu acest nume.");
        }
        c.setName(name);
        c.setDescription(blankToNull(req.description()));
        return dto(c);
    }

    @Transactional
    public void delete(Long id) {
        Category c = find(id);
        if (books.existsByCategoryId(id)) {
            throw ApiException.conflict("Categoria nu poate fi ștearsă: există cărți în ea.");
        }
        StoredFile banner = c.getBannerImage();
        categories.delete(c);
        categories.flush();
        fileService.delete(banner);
    }

    @Transactional
    public CategoryDto setBanner(Long id, MultipartFile file) {
        Category c = find(id);
        StoredFile old = c.getBannerImage();
        c.setBannerImage(fileService.storeImage(file, FileKind.BANNER));
        categories.saveAndFlush(c);
        fileService.delete(old);
        return dto(c);
    }

    @Transactional
    public CategoryDto removeBanner(Long id) {
        Category c = find(id);
        StoredFile old = c.getBannerImage();
        c.setBannerImage(null);
        categories.saveAndFlush(c);
        fileService.delete(old);
        return dto(c);
    }

    private CategoryDto dto(Category c) {
        return CategoryDto.from(c, books.countByCategoryId(c.getId()));
    }

    private Category find(Long id) {
        return categories.findById(id).orElseThrow(() -> ApiException.notFound("Categoria nu există."));
    }

    private static String blankToNull(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }
}
