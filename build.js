const fs = require('fs');
const path = require('path');

function parseMarkdown(markdown) {
    let html = markdown;
    
    // First, protect code blocks from other processing
    const codeBlocks = [];
    html = html.replace(/```(\w+)?\n([\s\S]*?)```/g, (match, lang, code) => {
        const placeholder = `__CODEBLOCK_${codeBlocks.length}__`;
        const langClass = lang ? ` class="language-${lang}"` : '';
        codeBlocks.push(`<pre><code${langClass}>${code.trim()}</code></pre>`);
        return placeholder;
    });
    
    // Convert headers
    html = html.replace(/^### (.*$)/gm, '<h3>$1</h3>');
    html = html.replace(/^## (.*$)/gm, '<h2>$1</h2>');
    html = html.replace(/^# (.*$)/gm, '<h1>$1</h1>');
    
    // Convert inline code (but not inside code blocks)
    html = html.replace(/`([^`]+)`/g, '<code>$1</code>');
    
    // Convert bold and italic text
    html = html.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
    html = html.replace(/\*(.*?)\*/g, '<em>$1</em>');
    
    // Process line by line for lists and paragraphs
    const lines = html.split('\n');
    let inList = false;
    let inOrderedList = false;
    let result = [];
    
    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        const isUnorderedItem = line.match(/^- (.*)$/);
        const isOrderedItem = line.match(/^\d+\. (.*)$/);
        const isHeader = line.match(/^<h[1-6]>/);
        const isCodeBlockPlaceholder = line.match(/__CODEBLOCK_\d+__/);
        
        if (isUnorderedItem) {
            if (!inList) {
                result.push('<ul>');
                inList = true;
            }
            if (inOrderedList) {
                result.push('</ol>');
                inOrderedList = false;
            }
            result.push(`<li>${isUnorderedItem[1]}</li>`);
        } else if (isOrderedItem) {
            if (!inOrderedList) {
                if (inList) {
                    result.push('</ul>');
                    inList = false;
                }
                result.push('<ol>');
                inOrderedList = true;
            }
            result.push(`<li>${isOrderedItem[1]}</li>`);
        } else {
            // Close any open lists
            if (inList) {
                result.push('</ul>');
                inList = false;
            }
            if (inOrderedList) {
                result.push('</ol>');
                inOrderedList = false;
            }
            
            // Add content
            if (line.trim() === '') {
                result.push('');
            } else if (isHeader || isCodeBlockPlaceholder || line.startsWith('<')) {
                result.push(line);
            } else {
                result.push(`<p>${line}</p>`);
            }
        }
    }
    
    // Close any remaining open lists
    if (inList) result.push('</ul>');
    if (inOrderedList) result.push('</ol>');
    
    // Restore code blocks
    let finalHtml = result.join('\n');
    codeBlocks.forEach((block, index) => {
        finalHtml = finalHtml.replace(`__CODEBLOCK_${index}__`, block);
    });
    
    return finalHtml;
}

function parseArticleFile(filePath) {
    const content = fs.readFileSync(filePath, 'utf8');
    const lines = content.split('\n');
    
    const metadata = {};
    let contentStart = 0;
    
    // Parse frontmatter
    if (lines[0] === '---') {
        for (let i = 1; i < lines.length; i++) {
            if (lines[i] === '---') {
                contentStart = i + 1;
                break;
            }
            const [key, ...valueParts] = lines[i].split(':');
            metadata[key.trim()] = valueParts.join(':').trim();
        }
    }
    
    const rawContent = lines.slice(contentStart).join('\n').trim();
    const htmlContent = parseMarkdown(rawContent);
    
    return { metadata, content: htmlContent };
}

function buildArticle(articlePath) {
    const template = fs.readFileSync('template.html', 'utf8');
    const { metadata, content } = parseArticleFile(articlePath);
    
    let html = template
        .replace(/\{\{title\}\}/g, metadata.title || 'Untitled')
        .replace(/\{\{date\}\}/g, metadata.date || 'Unknown Date')
        .replace(/\{\{category\}\}/g, metadata.category || 'General')
        .replace(/\{\{content\}\}/g, content);
    
    const outputPath = articlePath.replace('.md', '.html');
    fs.writeFileSync(outputPath, html);
    console.log(`Built: ${outputPath}`);
}

function buildAboutPage() {
    const template = fs.readFileSync('about-template.html', 'utf8');
    const { metadata, content } = parseArticleFile('about.md');
    
    let html = template
        .replace(/\{\{title\}\}/g, metadata.title || 'About')
        .replace(/\{\{content\}\}/g, content);
    
    fs.writeFileSync('about.html', html);
    console.log('Built: about.html');
}

// Build all .md files in articles directory
const articlesDir = './articles';
if (fs.existsSync(articlesDir)) {
    const files = fs.readdirSync(articlesDir);
    files.filter(file => file.endsWith('.md')).forEach(file => {
        buildArticle(path.join(articlesDir, file));
    });
}

// Build about page
buildAboutPage();

console.log('Build complete!');